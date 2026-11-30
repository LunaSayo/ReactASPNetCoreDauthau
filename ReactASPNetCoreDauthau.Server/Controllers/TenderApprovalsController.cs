using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ReactASPNetCoreDauthau.Server.Helpers;
using ReactASPNetCoreDauthau.Server.Models;

namespace ReactASPNetCoreDauthau.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TenderApprovalsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TenderApprovalsController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ========================================================================
        // [1] POST: api/TenderApprovals/{packageId}/review
        // Chuyển gói con sang trạng thái Đang đánh giá
        // CLOSED → REVIEWING
        // Ai làm: ADMIN / MANAGER / APPROVER
        // ========================================================================
        [HttpPost("{packageId}/review")]
        public async Task<IActionResult> StartReview(int packageId, [FromBody] RequesterRequest request)
        {
            var package = await _context.TenderPackages.FindAsync(packageId);
            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            if (package.Status != 3)
                return BadRequest(new { message = "Chỉ có thể đánh giá gói con đang ở trạng thái Đã đóng!" });

            var requester = await _context.Users.FindAsync(request.RequesterId);
            if (requester == null)
                return Unauthorized(new { message = "Không xác định được người thực hiện!" });

            var role = (requester.Role ?? "").ToUpper();
            if (role != "ADMIN" && role != "MANAGER" && role != "APPROVER")
                return StatusCode(403, new { message = "Bạn không có quyền đánh giá gói thầu!" });

            package.Status = 4;    // REVIEWING
            package.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "START_REVIEW",
                description: $"Bắt đầu đánh giá gói con '{package.PackageName}'",
                performedBy: request.RequesterId,
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new { message = "Bắt đầu đánh giá gói thầu con!" });
        }

        // ========================================================================
        // [2] POST: api/TenderApprovals/{packageId}/approve
        // Phê duyệt kết quả — chọn nhà thầu trúng
        // ÁP DỤNG NGUYÊN TẮC 4 MẮT:
        //   - Người duyệt PHẢI khác người tạo gói con
        //   - Chỉ ADMIN hoặc APPROVER mới được duyệt
        //   - MANAGER KHÔNG được duyệt
        // REVIEWING → AWARDED
        // ========================================================================
        [HttpPost("{packageId}/approve")]
        public async Task<IActionResult> Approve(int packageId, [FromBody] ApprovePackageRequest request)
        {
            // ----- Bước 1: Tìm gói con -----
            var package = await _context.TenderPackages
                .Include(p => p.Bids)
                .FirstOrDefaultAsync(p => p.PackageID == packageId);

            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            if (package.Status != 4)
                return BadRequest(new { message = "Chỉ có thể phê duyệt gói con đang ở trạng thái Đang đánh giá!" });

            // ----- Bước 2: Xác định người duyệt -----
            var approver = await _context.Users.FindAsync(request.ApproverId);
            if (approver == null)
                return Unauthorized(new { message = "Không xác định được người phê duyệt!" });

            var role = (approver.Role ?? "").ToUpper();

            // ✅ QUY TẮC 1: Chỉ ADMIN hoặc APPROVER mới được duyệt
            if (role != "ADMIN" && role != "APPROVER")
                return StatusCode(403, new { message = "Chỉ ADMIN hoặc APPROVER mới có quyền phê duyệt kết quả!" });

            // ✅ QUY TẮC 2 (4 MẮT): Người duyệt phải KHÁC người tạo
            if (package.CreatedBy.HasValue && package.CreatedBy.Value == request.ApproverId)
                return StatusCode(403, new { message = "Nguyên tắc 4 mắt: Bạn không thể tự duyệt gói thầu do chính mình tạo!" });

            // ----- Bước 3: Kiểm tra hồ sơ trúng thầu -----
            var winningBid = await _context.Bids
                .Include(b => b.Vendor)
                .FirstOrDefaultAsync(b => b.BidID == request.WinningBidID);

            if (winningBid == null)
                return NotFound(new { message = "Không tìm thấy hồ sơ dự thầu được chọn!" });

            if (winningBid.PackageID != packageId)
                return BadRequest(new { message = "Hồ sơ không thuộc gói thầu con này!" });

            // ----- Bước 4: Cập nhật gói con -----
            package.Status = 5;                 // AWARDED
            package.WinningBidID = winningBid.BidID;
            package.WinningVendorID = winningBid.VendorID;
            package.WinningAmount = winningBid.BidAmount;
            package.ApprovedBy = request.ApproverId;
            package.ApprovedAt = DateTime.Now;
            package.AwardedAt = DateTime.Now;
            package.UpdatedAt = DateTime.Now;

            // Đánh dấu hồ sơ trúng thầu
            winningBid.IsSelected = true;

            // Bỏ chọn các hồ sơ khác cùng gói
            var otherBids = await _context.Bids
                .Where(b => b.PackageID == packageId && b.BidID != winningBid.BidID)
                .ToListAsync();
            foreach (var b in otherBids)
                b.IsSelected = false;

            await _context.SaveChangesAsync();

            // ----- Bước 5: Ghi log -----
            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "APPROVE_PACKAGE",
                description: $"Phê duyệt gói con '{package.PackageName}'. " +
                             $"Nhà thầu trúng: {winningBid.Vendor?.CompanyName ?? "N/A"} — " +
                             $"Giá: {winningBid.BidAmount:N0} VNĐ",
                performedBy: request.ApproverId,
                newValue: System.Text.Json.JsonSerializer.Serialize(new
                {
                    WinningBidID = winningBid.BidID,
                    WinningVendorID = winningBid.VendorID,
                    WinningAmount = winningBid.BidAmount
                }),
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new
            {
                message = "Phê duyệt kết quả thành công!",
                winningVendor = winningBid.Vendor?.CompanyName,
                winningAmount = winningBid.BidAmount
            });
        }

        // ========================================================================
        // [3] POST: api/TenderApprovals/{packageId}/contract
        // Đánh dấu đã ký hợp đồng
        // AWARDED → CONTRACTED
        // ========================================================================
        [HttpPost("{packageId}/contract")]
        public async Task<IActionResult> MarkContractSigned(int packageId, [FromBody] RequesterRequest request)
        {
            var package = await _context.TenderPackages.FindAsync(packageId);
            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            if (package.Status != 5)
                return BadRequest(new { message = "Chỉ có thể đánh dấu hợp đồng cho gói con đã phê duyệt!" });

            var requester = await _context.Users.FindAsync(request.RequesterId);
            if (requester == null)
                return Unauthorized(new { message = "Không xác định được người thực hiện!" });

            var role = (requester.Role ?? "").ToUpper();
            if (role != "ADMIN" && role != "APPROVER")
                return StatusCode(403, new { message = "Chỉ ADMIN hoặc APPROVER mới có quyền xác nhận hợp đồng!" });

            package.Status = 6;                 // CONTRACTED
            package.ContractSignedAt = DateTime.Now;
            package.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "CONTRACT_SIGNED",
                description: $"Đã ký hợp đồng cho gói con '{package.PackageName}'",
                performedBy: request.RequesterId,
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new { message = "Đã xác nhận ký hợp đồng!" });
        }

        // ========================================================================
        // [4] POST: api/TenderApprovals/{packageId}/complete
        // Đánh dấu hoàn thành
        // CONTRACTED → COMPLETED
        // ========================================================================
        [HttpPost("{packageId}/complete")]
        public async Task<IActionResult> Complete(int packageId, [FromBody] RequesterRequest request)
        {
            var package = await _context.TenderPackages.FindAsync(packageId);
            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            if (package.Status != 6)
                return BadRequest(new { message = "Chỉ có thể hoàn thành gói con đã ký hợp đồng!" });

            package.Status = 7;                 // COMPLETED
            package.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "COMPLETE_PACKAGE",
                description: $"Hoàn thành gói con '{package.PackageName}'",
                performedBy: request.RequesterId,
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new { message = "Đánh dấu hoàn thành gói thầu con!" });
        }

        // ========================================================================
        // [5] GET: api/TenderApprovals/pending
        // Danh sách các gói con đang chờ duyệt
        // ========================================================================
        [HttpGet("pending")]
        public async Task<IActionResult> GetPendingApprovals()
        {
            var pending = await _context.TenderPackages
                .Where(p => p.Status == 4)          // REVIEWING
                .Include(p => p.Tender)
                .Include(p => p.Creator)
                .Select(p => new
                {
                    p.PackageID,
                    p.PackageCode,
                    p.PackageName,
                    p.Budget,
                    TenderTitle = p.Tender.Title,
                    CreatorName = p.Creator != null ? p.Creator.FullName : "N/A",
                    p.CreatedAt,
                    BidsCount = p.Bids.Count
                })
                .OrderBy(p => p.CreatedAt)
                .ToListAsync();

            return Ok(pending);
        }
    }

    // ============================================================================
    // DTO CLASSES
    // ============================================================================
    public class ApprovePackageRequest
    {
        public int ApproverId { get; set; }
        public int WinningBidID { get; set; }
    }
}
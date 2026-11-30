using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ReactASPNetCoreDauthau.Server.Helpers;
using ReactASPNetCoreDauthau.Server.Models;

namespace ReactASPNetCoreDauthau.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TenderPackagesController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TenderPackagesController(ApplicationDbContext context)
        {
            _context = context;
        }

        // ========================================================================
        // [1] GET: api/TenderPackages/tender/{tenderId}
        // Lấy danh sách gói con của 1 gói chính
        // ========================================================================
        [HttpGet("tender/{tenderId}")]
        public async Task<IActionResult> GetByTender(int tenderId)
        {
            var packages = await _context.TenderPackages
                .Where(p => p.TenderID == tenderId)
                .Select(p => new
                {
                    p.PackageID,
                    p.TenderID,
                    p.PackageCode,
                    p.PackageName,
                    p.Description,
                    p.Budget,
                    p.BidClosingDate,
                    p.BidOpeningDate,
                    p.Status,
                    p.ApprovedBy,
                    ApprovedByName = p.Approver != null ? p.Approver.FullName : null,
                    p.ApprovedAt,
                    p.WinningBidID,
                    p.WinningVendorID,
                    WinningVendorName = p.WinningVendor != null ? p.WinningVendor.CompanyName : null,
                    p.WinningAmount,
                    p.AwardedAt,
                    p.ContractSignedAt,
                    p.CreatedBy,
                    CreatedByName = p.Creator != null ? p.Creator.FullName : null,
                    p.CreatedAt,
                    p.UpdatedAt,
                    BidsCount = p.Bids.Count,
                    // Countdown tính sẵn cho frontend
                    DaysLeft = p.BidClosingDate != null
                        ? (int?)Math.Ceiling((p.BidClosingDate.Value - DateTime.Now).TotalDays)
                        : null,
                    IsExpired = p.BidClosingDate != null && p.BidClosingDate.Value < DateTime.Now
                })
                .OrderBy(p => p.PackageID)
                .ToListAsync();

            return Ok(packages);
        }

        // ========================================================================
        // [2] GET: api/TenderPackages/{id}
        // Chi tiết 1 gói con
        // ========================================================================
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var package = await _context.TenderPackages
                .Include(p => p.Tender)
                .Include(p => p.Approver)
                .Include(p => p.Creator)
                .Include(p => p.WinningVendor)
                .Include(p => p.Bids)
                .FirstOrDefaultAsync(p => p.PackageID == id);

            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            return Ok(new
            {
                package.PackageID,
                package.TenderID,
                TenderTitle = package.Tender?.Title,
                package.PackageCode,
                package.PackageName,
                package.Description,
                package.Budget,
                package.BidClosingDate,
                package.BidOpeningDate,
                package.Status,
                package.ApprovedBy,
                ApprovedByName = package.Approver?.FullName,
                package.ApprovedAt,
                package.WinningBidID,
                package.WinningVendorID,
                WinningVendorName = package.WinningVendor?.CompanyName,
                package.WinningAmount,
                package.AwardedAt,
                package.ContractSignedAt,
                package.CreatedBy,
                CreatedByName = package.Creator?.FullName,
                package.CreatedAt,
                package.UpdatedAt,
                BidsCount = package.Bids?.Count ?? 0
            });
        }

        // ========================================================================
        // [3] POST: api/TenderPackages
        // Tạo gói con mới
        // Body: { tenderId, packageCode, packageName, description, budget,
        //         bidClosingDate, bidOpeningDate, createdBy }
        // ========================================================================
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreatePackageRequest request)
        {
            // ----- Validate -----
            if (string.IsNullOrWhiteSpace(request.PackageName))
                return BadRequest(new { message = "Tên gói con không được để trống!" });

            if (request.Budget <= 0)
                return BadRequest(new { message = "Ngân sách phải lớn hơn 0!" });

            var tender = await _context.Tenders.FindAsync(request.TenderID);
            if (tender == null)
                return NotFound(new { message = "Không tìm thấy gói thầu chính!" });

            var creator = await _context.Users.FindAsync(request.CreatedBy);
            if (creator == null)
                return Unauthorized(new { message = "Không xác định được người tạo!" });

            // ----- Tạo gói con -----
            var package = new TenderPackage
            {
                TenderID = request.TenderID,
                PackageCode = request.PackageCode,
                PackageName = request.PackageName,
                Description = request.Description,
                Budget = request.Budget,
                BidClosingDate = request.BidClosingDate,
                BidOpeningDate = request.BidOpeningDate,
                Status = 0,                  // DRAFT — luôn bắt đầu từ nháp
                CreatedBy = request.CreatedBy,
                CreatedAt = DateTime.Now
            };

            _context.TenderPackages.Add(package);
            await _context.SaveChangesAsync();

            // ----- Ghi log -----
            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: request.TenderID,
                packageId: package.PackageID,
                action: "CREATE_PACKAGE",
                description: $"Tạo gói con '{package.PackageName}'",
                performedBy: request.CreatedBy,
                newValue: System.Text.Json.JsonSerializer.Serialize(new
                {
                    package.PackageName,
                    package.Budget,
                    package.BidClosingDate
                }),
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new
            {
                message = "Tạo gói thầu con thành công!",
                packageId = package.PackageID
            });
        }

        // ========================================================================
        // [4] PUT: api/TenderPackages/{id}
        // Cập nhật gói con — CHỈ KHI CÒN Ở TRẠNG THÁI DRAFT
        // ========================================================================
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] UpdatePackageRequest request)
        {
            var package = await _context.TenderPackages.FindAsync(id);
            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            // Chỉ cho sửa khi DRAFT
            if (package.Status != 0)
                return BadRequest(new { message = "Chỉ có thể sửa gói con khi còn ở trạng thái Nháp!" });

            var requester = await _context.Users.FindAsync(request.RequesterId);
            if (requester == null)
                return Unauthorized(new { message = "Không xác định được người thực hiện!" });

            // ----- Lưu old value để log -----
            var oldValue = System.Text.Json.JsonSerializer.Serialize(new
            {
                package.PackageName,
                package.Budget,
                package.BidClosingDate,
                package.Description
            });

            // ----- Cập nhật -----
            if (!string.IsNullOrWhiteSpace(request.PackageName))
                package.PackageName = request.PackageName;

            if (!string.IsNullOrWhiteSpace(request.PackageCode))
                package.PackageCode = request.PackageCode;

            if (request.Description != null)
                package.Description = request.Description;

            if (request.Budget.HasValue && request.Budget.Value > 0)
                package.Budget = request.Budget.Value;

            if (request.BidClosingDate.HasValue)
                package.BidClosingDate = request.BidClosingDate;

            if (request.BidOpeningDate.HasValue)
                package.BidOpeningDate = request.BidOpeningDate;

            package.UpdatedAt = DateTime.Now;

            await _context.SaveChangesAsync();

            // ----- Ghi log -----
            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "UPDATE_PACKAGE",
                description: $"Cập nhật gói con '{package.PackageName}'",
                performedBy: request.RequesterId,
                oldValue: oldValue,
                newValue: System.Text.Json.JsonSerializer.Serialize(new
                {
                    package.PackageName,
                    package.Budget,
                    package.BidClosingDate,
                    package.Description
                }),
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new { message = "Cập nhật gói thầu con thành công!" });
        }

        // ========================================================================
        // [5] POST: api/TenderPackages/{id}/publish
        // Công bố gói con (DRAFT → PUBLISHED)
        // ========================================================================
        [HttpPost("{id}/publish")]
        public async Task<IActionResult> Publish(int id, [FromBody] RequesterRequest request)
        {
            var package = await _context.TenderPackages.FindAsync(id);
            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            if (package.Status != 0)
                return BadRequest(new { message = "Chỉ có thể công bố gói con đang ở trạng thái Nháp!" });

            var requester = await _context.Users.FindAsync(request.RequesterId);
            if (requester == null)
                return Unauthorized(new { message = "Không xác định được người thực hiện!" });

            // Validate: phải có ngày đóng thầu
            if (package.BidClosingDate == null)
                return BadRequest(new { message = "Phải có ngày đóng thầu trước khi công bố!" });

            package.Status = 1;    // PUBLISHED
            package.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "PUBLISH_PACKAGE",
                description: $"Công bố gói con '{package.PackageName}'",
                performedBy: request.RequesterId,
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new { message = "Công bố gói thầu con thành công!" });
        }

        // ========================================================================
        // [6] POST: api/TenderPackages/{id}/open
        // Mở nhận hồ sơ (PUBLISHED → OPEN)
        // ========================================================================
        [HttpPost("{id}/open")]
        public async Task<IActionResult> Open(int id, [FromBody] RequesterRequest request)
        {
            var package = await _context.TenderPackages.FindAsync(id);
            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            if (package.Status != 1)
                return BadRequest(new { message = "Chỉ có thể mở gói con đang ở trạng thái Đã công bố!" });

            package.Status = 2;    // OPEN
            package.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "OPEN_PACKAGE",
                description: $"Mở nhận hồ sơ gói con '{package.PackageName}'",
                performedBy: request.RequesterId,
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new { message = "Mở nhận hồ sơ thành công!" });
        }

        // ========================================================================
        // [7] POST: api/TenderPackages/{id}/close
        // Đóng nhận hồ sơ (OPEN → CLOSED)
        // ========================================================================
        [HttpPost("{id}/close")]
        public async Task<IActionResult> Close(int id, [FromBody] RequesterRequest request)
        {
            var package = await _context.TenderPackages.FindAsync(id);
            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            if (package.Status != 2)
                return BadRequest(new { message = "Chỉ có thể đóng gói con đang ở trạng thái Đang mở!" });

            package.Status = 3;    // CLOSED
            package.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "CLOSE_PACKAGE",
                description: $"Đóng nhận hồ sơ gói con '{package.PackageName}'",
                performedBy: request.RequesterId,
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new { message = "Đóng nhận hồ sơ thành công!" });
        }

        // ========================================================================
        // [8] POST: api/TenderPackages/{id}/cancel
        // Hủy gói con (bất kỳ → CANCELLED) — chỉ ADMIN hoặc APPROVER
        // ========================================================================
        [HttpPost("{id}/cancel")]
        public async Task<IActionResult> Cancel(int id, [FromBody] CancelPackageRequest request)
        {
            var package = await _context.TenderPackages.FindAsync(id);
            if (package == null)
                return NotFound(new { message = "Không tìm thấy gói thầu con!" });

            if (package.Status == 8)
                return BadRequest(new { message = "Gói con đã bị hủy trước đó!" });

            var requester = await _context.Users.FindAsync(request.RequesterId);
            if (requester == null)
                return Unauthorized(new { message = "Không xác định được người thực hiện!" });

            var role = (requester.Role ?? "").ToUpper();
            if (role != "ADMIN" && role != "APPROVER")
                return StatusCode(403, new { message = "Chỉ ADMIN hoặc APPROVER mới có quyền hủy gói thầu!" });

            package.Status = 8;    // CANCELLED
            package.UpdatedAt = DateTime.Now;
            await _context.SaveChangesAsync();

            await AuditLogHelper.WriteLogAsync(
                _context,
                tenderId: package.TenderID,
                packageId: package.PackageID,
                action: "CANCEL_PACKAGE",
                description: $"Hủy gói con '{package.PackageName}'. Lý do: {request.Reason}",
                performedBy: request.RequesterId,
                ipAddress: HttpContext.Connection.RemoteIpAddress?.ToString()
            );

            return Ok(new { message = "Hủy gói thầu con thành công!" });
        }
    }

    // ============================================================================
    // DTO CLASSES
    // ============================================================================
    public class CreatePackageRequest
    {
        public int TenderID { get; set; }
        public string? PackageCode { get; set; }
        public string PackageName { get; set; }
        public string? Description { get; set; }
        public decimal Budget { get; set; }
        public DateTime? BidClosingDate { get; set; }
        public DateTime? BidOpeningDate { get; set; }
        public int CreatedBy { get; set; }
    }

    public class UpdatePackageRequest
    {
        public int RequesterId { get; set; }
        public string? PackageCode { get; set; }
        public string? PackageName { get; set; }
        public string? Description { get; set; }
        public decimal? Budget { get; set; }
        public DateTime? BidClosingDate { get; set; }
        public DateTime? BidOpeningDate { get; set; }
    }

    public class RequesterRequest
    {
        public int RequesterId { get; set; }
    }

    public class CancelPackageRequest
    {
        public int RequesterId { get; set; }
        public string? Reason { get; set; }
    }
}
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ReactASPNetCoreDauthau.Server.Models;
using System.IO;

namespace ReactASPNetCoreDauthau.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class BidsController : ControllerBase
    {
        private      ApplicationDbContext _context;

        public BidsController(ApplicationDbContext context)
        {
            _context = context;
        }

        // =========================================================================
        // API 1: LẤY DANH SÁCH NỘP THẦU MỚI NHẤT CỦA MỖI NHÀ THẦU (DÀNH CHO ADMIN MÀN HÌNH CHÍNH)
        // =========================================================================
        [HttpGet("tender/{tenderId}/latest")]
        public async Task<IActionResult> GetLatestBids(int tenderId)
        {
            try
            {
                // 1. Lấy toàn bộ dữ liệu thô và xử lý NULL ngay tại câu lệnh SQL Server
                var allBids = await _context.Bids
                    .Where(b => b.TenderID == tenderId)
                    .Select(b => new
                    {
                        BidID = b.BidID,
                        TenderID = b.TenderID,
                        VendorID = b.VendorID,
                        BidAmount = b.BidAmount,
                        SubmissionDate = b.SubmissionDate,
                        Note = b.Note ?? "",
                        IsSelected = b.IsSelected,
                        // ĐẶC TRỊ LỖI NULL FILESIZE: Nếu NULL ở DB thì trả về chuỗi trống hoặc mặc định luôn
                        FileSize = b.FileSize ?? "0.00 MB"
                    })
                    .ToListAsync();

                if (!allBids.Any())
                {
                    return Ok(new List<BidSubmissionDto>());
                }

                // 2. Gom nhóm (GroupBy) trên bộ nhớ máy chủ để lấy bản ghi mới nhất của từng nhà thầu
                var latestBids = allBids
                    .GroupBy(b => b.VendorID)
                    .Select(g =>
                    {
                        var latestBidInGroup = g.OrderByDescending(b => b.SubmissionDate).First();

                        // Lấy thông tin tên công ty từ bảng Vendors (hoặc Users tùy cấu trúc hệ thống của bạn)
                        var companyName = _context.Vendors
                            .Where(v => v.VendorID == g.Key)
                            .Select(v => v.CompanyName)
                            .FirstOrDefault() ?? $"Nhà thầu số {g.Key}";

                        return new BidSubmissionDto
                        {
                            BidId = latestBidInGroup.BidID,
                            TenderId = latestBidInGroup.TenderID,
                            VendorId = g.Key,
                            CompanyName = companyName,
                            BidAmount = latestBidInGroup.BidAmount,
                            SubmissionDate = latestBidInGroup.SubmissionDate,
                            Note = latestBidInGroup.Note,
                            IsSelected = latestBidInGroup.IsSelected,
                            TotalSubmissions = g.Count()
                        };
                    })
                    .ToList();

                return Ok(latestBids);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[LỖI MAP DATA NULL BIDS]: {ex.Message}");
                return StatusCode(500, new { message = "Lỗi xử lý trường trống từ cơ sở dữ liệu!", error = ex.Message });
            }
        }

        // =========================================================================
        // API 2: LẤY LỊCH SỬ TẤT CẢ CÁC LẦN NỘP CỦA 1 NHÀ THẦU CỤ THỂ TẠI GÓI THẦU ĐÓ
        // =========================================================================
        [HttpGet("tender/{tenderId}/vendor/{vendorId}/history")]
        public async Task<IActionResult> GetBidHistory(int tenderId, int vendorId)
        {
            var history = await _context.Bids
                .Where(b => b.TenderID == tenderId && b.VendorID == vendorId)
                .OrderByDescending(b => b.SubmissionDate) // Thằng mới nhất xếp trên đầu
                .Select(b => new
                {
                    b.BidID,
                    b.BidAmount,
                    b.SubmissionDate,
                    b.Note,
                    b.ProposalFileUrl
                })
                .ToListAsync();

            return Ok(history);
        }

        // =========================================================================
        // API 3: VENDOR NỘP THẦU (SỬA LẠI LOGIC ĐỂ LUÔN LƯU ĐƠN VỊ MB XUỐNG SQL)
        // =========================================================================
        [HttpPost]
        public async Task<IActionResult> CreateBid(
        [FromForm] int tenderId,
        [FromForm] int vendorId,
        [FromForm] decimal bidAmount,
        [FromForm] string note,
        IFormFile proposalFile)
        {
            // 1. Kiểm tra gói thầu có tồn tại ?
            var tender = await _context.Tenders.FindAsync(tenderId);
            if (tender == null)
            {
                return NotFound(new { message = "Gói thầu không tồn tại trên hệ thống!" });
            }

            // 2. Kiểm tra giá trần
            if (bidAmount > tender.Budget)
            {
                return BadRequest(new { message = $"Giá chào thầu không được vượt quá ngân sách trần ({tender.Budget:N0} VNĐ)!" });
            }

            // 3. Đọc đường dẫn động từ DB
            var setting = await _context.SystemSettings.FirstOrDefaultAsync(s => s.SettingKey == "UploadDirectory");
            string baseUploadFolder = setting?.SettingValue ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads", "proposals");

            string fileUrl = "";
            string displaySize = "0.00 MB"; // Đặt mặc định theo chuẩn MB luôn

            if (proposalFile != null && proposalFile.Length > 0)
            {
                // 🔥 ĐOẠN ĐỔI LOGIC: Luôn quy đổi Byte ra MB (chia cho 1024^2) và làm tròn 2 chữ số thập phân
                double fileLengthBytes = proposalFile.Length;
                double fileLengthMbytes = fileLengthBytes / (1024 * 1024);
                displaySize = $"{fileLengthMbytes:F2} MB"; // Kết quả luôn ra dạng: "0.21 MB" hoặc "5.45 MB"

                var fileExtension = Path.GetExtension(proposalFile.FileName).ToLower();

                // Tạo thư mục nếu đường dẫn máy khác chưa có
                if (!Directory.Exists(baseUploadFolder))
                    Directory.CreateDirectory(baseUploadFolder);

                var uniqueFileName = $"{Guid.NewGuid()}{fileExtension}";
                var filePath = Path.Combine(baseUploadFolder, uniqueFileName);

                using (var fileStream = new FileStream(filePath, FileMode.Create))
                {
                    await proposalFile.CopyToAsync(fileStream);
                }

                fileUrl = $"/uploads/proposals/{uniqueFileName}";
            }

            // 4. Khởi tạo Object Entity để map xuống database SQL Server
            var newBid = new Bid
            {
                TenderID = tenderId,
                VendorID = vendorId,
                BidAmount = bidAmount,
                Note = note ?? "",
                ProposalFileUrl = fileUrl,
                FileSize = displaySize, // Chuỗi lưu xuống DB bây giờ chắc chắn 100% kết thúc bằng chữ "MB"
                SubmissionDate = DateTime.Now,
                IsSelected = false
            };

            _context.Bids.Add(newBid);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Hồ sơ đấu thầu đã được ghi nhận thành công!" });
        }

        // Class phụ để hứng JSON chữ thường mượt mà từ React gửi qua
        public class BidSubmissionDto
        {
            public int BidId { get; set; }
            public int TenderId { get; set; }
            public int VendorId { get; set; }
            public string CompanyName { get; set; }
            public decimal BidAmount { get; set; }
            public DateTime SubmissionDate { get; set; }
            public string Note { get; set; }
            public bool IsSelected { get; set; }
            public int TotalSubmissions { get; set; }
        }

        public class BidRequest
        {
            public int tenderId { get; set; }
            public int vendorId { get; set; }
            public decimal bidAmount { get; set; }
            public string note { get; set; }
            public string proposalFileUrl { get; set; }
        }
    }
}
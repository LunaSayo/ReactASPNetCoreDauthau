using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ReactASPNetCoreDauthau.Server.Models;
using System.Globalization;

namespace ReactASPNetCoreDauthau.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TendersController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TendersController(ApplicationDbContext context)
        {
            _context = context;
        }
        // ========================================================================
        // API Test: Lấy thử danh sách từ bảng Tenders có sẵn trong SQL
        // ========================================================================
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var data = await _context.Tenders.ToListAsync();
            return Ok(data);
        }

        [HttpGet("latest")]
        public async Task<ActionResult> GetLatestTenders()
        {
            var tenders = await _context.Tenders
                .OrderByDescending(t => t.PostedDate)
                .Take(5)
                .Select(t => new {
                   
                    TenderID = t.TenderId, 
                    Title = t.Title,
                    Description = t.Description,
                    PostedDate = t.PostedDate,
                    Deadline = t.Deadline,
                    Budget = t.Budget,
                    Status = t.Status,
                    BidsCount = t.Bids.Count
                })
                .ToListAsync();

            return Ok(tenders);
        }

        // ========================================================================
        // API TẠO GÓI THẦU MỚI (Dành cho Admin)
        // ========================================================================
        [HttpPost]
        public async Task<IActionResult> CreateTender([FromBody] TenderRequest request)
        {
            // Kiểm tra dữ liệu đầu vào cơ bản
            if (string.IsNullOrEmpty(request.title))
            {
                return BadRequest(new { message = "Tên gói thầu không được để trống!" });
            }
            DateTime finalDeadline;
            String[] formats = { "dd/MM/yyyy", "yyyy-MM-dd", "MM/dd/yyyy" };

            if (!DateTime.TryParseExact(request.deadline, formats, CultureInfo.InvariantCulture, DateTimeStyles.None, out finalDeadline))
            {
                // Nếu người dùng nhập chuỗi bậy bạ không đúng định dạng ngày, tự động cho hạn 30 ngày sau
                finalDeadline = DateTime.Now.AddDays(30);
            }

            // Tạo đối tượng Tender mới để lưu xuống DB (Đổi tên Model 'Tender' nếu bên bạn viết khác)
            var newTender = new Tender
            {
                Title = request.title,
                Description = request.description,
                Budget = request.budget,               
                Deadline = finalDeadline,
                PostedDate = DateTime.Now, // Tự động lấy ngày giờ hiện tại của máy chủ
                Status = 1       // Mặc định gói thầu mới tạo sẽ ở trạng thái Hoạt động
            };

            _context.Tenders.Add(newTender);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Phát hành gói thầu mới thành công!" });
        }


        // ========================================================================
        // GET: api/Tenders/{id}/with-packages
        // Lấy gói chính kèm danh sách gói con
        // ========================================================================
        [HttpGet("{id}/with-packages")]
        public async Task<IActionResult> GetWithPackages(int id)
        {
            var tender = await _context.Tenders
                .Include(t => t.Creator)
                .FirstOrDefaultAsync(t => t.TenderId == id);

            if (tender == null)
                return NotFound(new { message = "Không tìm thấy gói thầu!" });

            var packages = await _context.TenderPackages
                .Where(p => p.TenderID == id)
                .Include(p => p.Approver)
                .Include(p => p.WinningVendor)
                .OrderBy(p => p.PackageID)
                .Select(p => new
                {
                    p.PackageID,
                    p.PackageCode,
                    p.PackageName,
                    p.Budget,
                    p.BidClosingDate,
                    p.BidOpeningDate,
                    p.Status,
                    ApprovedByName = p.Approver != null ? p.Approver.FullName : null,
                    p.ApprovedAt,
                    WinningVendorName = p.WinningVendor != null ? p.WinningVendor.CompanyName : null,
                    p.WinningAmount,
                    p.AwardedAt,
                    BidsCount = p.Bids.Count
                })
                .ToListAsync();

            return Ok(new
            {
                tender.TenderId,
                tender.TenderCode,
                tender.Title,
                tender.Description,
                tender.Budget,
                tender.PostedDate,
                tender.Deadline,
                tender.Status,
                tender.StartDate,
                tender.EndDate,
                CreatorName = tender.Creator?.FullName,
                Packages = packages,
                TotalPackages = packages.Count,
                AwardedCount = packages.Count(p => p.Status >= 5)
            });
        }
        // ========================================================================
        // GET: api/Tenders/latest-with-packages
        // Danh sách gói chính kèm thông tin gói con (cho Dashboard)
        // ========================================================================
        [HttpGet("latest-with-packages")]
        public async Task<IActionResult> GetLatestWithPackages()
        {
            var tenders = await _context.Tenders
                .OrderByDescending(t => t.PostedDate)
                .Select(t => new
                {
                    t.TenderId,
                    t.TenderCode,
                    t.Title,
                    t.Description,
                    t.Budget,
                    t.PostedDate,
                    t.Deadline,
                    t.Status,
                    PackagesCount = t.Packages.Count,
                    AwardedCount = t.Packages.Count(p => p.Status >= 5),
                    TotalBidsCount = t.Bids.Count
                })
                .ToListAsync();

            return Ok(tenders);
        }

        // Class phụ để hứng data từ React gửi qua (đồng bộ chữ thường chữ hoa)
        public class TenderRequest
        {
            public string title { get; set; }
            public string description { get; set; }
            public decimal budget { get; set; }
            public string deadline { get; set; }
        }
    }
}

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
        // API Test: Lấy thử danh sách từ bảng Tenders có sẵn trong SQL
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

        // API TẠO GÓI THẦU MỚI (Dành cho Admin)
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

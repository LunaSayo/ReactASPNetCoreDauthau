using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ReactASPNetCoreDauthau.Server.Models;

namespace ReactASPNetCoreDauthau.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class UsersController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public UsersController(ApplicationDbContext context)
        {
            _context = context;
        }

        // 1. API ĐĂNG NHẬP: ĐỌC TRỰC TIẾP VENDORID TỪ BẢNG USERS VÌ CÓ SẴN CỘT
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.UserName == request.UserName && u.PasswordHash == request.PasswordHash);

            if (user == null)
            {
                return BadRequest(new { message = "Tài khoản hoặc mật khẩu không chính xác!" });
            }

            if (user.IsAcive == false)
            {
                return BadRequest(new { message = "Tài khoản của bạn đã bị khóa!" });
            }

            return Ok(new
            {
                userId = user.UserID,
                username = user.UserName,
                fullName = user.FullName,
                role = user.Role,
                // Do bảng Users của bạn có cột VendorID/VendorId, ta đọc trực tiếp luôn không cần chạy qua bảng kia tìm nữa
                vendorId = user.VendorID != 0 ? user.VendorID : null
            });
        }

        // 2. API ĐĂNG KÝ: TẠO VENDOR TRƯỚC -> LẤY VENDORID -> TẠO USER ĐÍNH KÈM
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            if (string.IsNullOrEmpty(request.UserName) || string.IsNullOrEmpty(request.PasswordHash))
            {
                return BadRequest(new { message = "Tài khoản và mật khẩu không được để trống!" });
            }

            var isExist = await _context.Users.AnyAsync(u => u.UserName == request.UserName);
            if (isExist)
            {
                return BadRequest(new { message = "Tên đăng nhập này đã tồn tại trên hệ thống!" });
            }

            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // Bước A: Tạo thông tin chi tiết Doanh nghiệp (Vendor) trước
                var newVendor = new Vendor
                {
                    CompanyName = request.CompanyName,
                    TaxCode = request.TaxCode,
                    Email = request.Email,
                    Phone = request.Phone,
                    Address = request.Address,
                    CreatedAt = DateTime.Now // Bảng của bạn cột này kiểu DateTime trong migration
                };

                _context.Vendors.Add(newVendor);
                await _context.SaveChangesAsync(); // Lưu để SQL sinh tự động mã VendorID cho đối tượng newVendor

                // Bước B: Tạo tài khoản đăng nhập (User), gắn VendorID vừa sinh vào khóa ngoại của User
                var newUser = new User
                {
                    UserName = request.UserName,
                    PasswordHash = request.PasswordHash,
                    FullName = request.FullName, // Tên người đại diện liên hệ
                    Role = "Vendor",
                    IsAcive = true,

                    // Gán cho cả 2 thuộc tính (chữ HOA và chữ thường) để đảm bảo an toàn tuyệt đối với EF Core
                    VendorID = newVendor.VendorID,

                };

                _context.Users.Add(newUser);
                await _context.SaveChangesAsync();

                await transaction.CommitAsync(); // Xác nhận lưu thành công cả 2 bảng
                return Ok(new { message = "Đăng ký tài khoản và thông tin nhà thầu thành công!" });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync(); // Hủy bỏ dữ liệu rác nếu lỗi
                var innerMsg = ex.InnerException != null ? ex.InnerException.Message : ex.Message;
                return StatusCode(500, new { message = "Lỗi hệ thống đăng ký: " + innerMsg });
            }
        }
    }

    public class LoginRequest
    {
        public string UserName { get; set; }
        public string PasswordHash { get; set; }
    }

    public class RegisterRequest
    {
        public string UserName { get; set; }
        public string PasswordHash { get; set; }
        public string FullName { get; set; }
        public string CompanyName { get; set; }
        public string TaxCode { get; set; }
        public string Email { get; set; }
        public string Phone { get; set; }
        public string Address { get; set; }
    }
}
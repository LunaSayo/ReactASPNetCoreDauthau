using Microsoft.AspNetCore.Authorization;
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

        //============== 1. API ĐĂNG NHẬP: ĐỌC TRỰC TIẾP VENDORID TỪ BẢNG USERS VÌ CÓ SẴN CỘT ==============//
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
                vendorId = user.VendorID != 0 ? user.VendorID : null,
                lastLoginAt = user.LastLoginAt
            });
        }

        //============== 2. API ĐĂNG KÝ: TẠO VENDOR TRƯỚC -> LẤY VENDORID -> TẠO USER ĐÍNH KÈM  ==============//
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
                    CreatedAt = DateTime.Now,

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

        //============== 3. API ĐỔI MẬT KHẨU ==============//
        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            if (dto == null || string.IsNullOrWhiteSpace(dto.NewPassword))
            {
                return BadRequest(new { message = "Mật khẩu mới không được để trống!" });
            }

            var user = await _context.Users.FindAsync(dto.UserId);
            if (user == null)
            {
                return NotFound(new { message = "Không tìm thấy người dùng!" });
            }

            // Kiểm tra mật khẩu cũ (giả định lưu khớp chuỗi direct hoặc qua hash tùy project của bạn)
            if (user.PasswordHash != dto.OldPassword)
            {
                return BadRequest(new { message = "Mật khẩu hiện tại không chính xác!" });
            }

            // Cập nhật mật khẩu mới
            user.PasswordHash = dto.NewPassword;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Đổi mật khẩu thành công!" });
        }

        //============== 4. API LẤY DANH SÁCH THÔNG TIN NHÀ THẦU ==============//
        // GET: api/Users/vendors
        [HttpGet("vendors")]
        public async Task<IActionResult> GetVendors()
        {
            try
            {
                var vendors = await (from u in _context.Users
                                     join v in _context.Vendors on u.VendorID equals v.VendorID // Hoặc v.Id tùy model Vendor
                                     where u.Role == "Vendor" // Lọc theo role nếu cần
                                     select new
                                     {
                                         id = v.VendorID,
                                         userId = u.UserID, // Hoặc u.Id
                                         userName = u.UserName,
                                         passwordHash = u.PasswordHash,
                                         role = u.Role,
                                         fullName = u.FullName,
                                         companyName = v.CompanyName,
                                         taxCode = v.TaxCode,
                                         email = v.Email,
                                         phone = v.Phone,
                                         address = v.Address,
                                         createdAt = u.CreatedAt,
                                         lastLoginAt = u.LastLoginAt
                                     }).ToListAsync();




                return Ok(vendors);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Lỗi khi lấy danh sách nhà thầu: " + ex.Message });
            }
        }
        //==============  5. API LẤY DANH SÁCH TÀI KHOẢN NỘI BỘ (ADMIN / MANAGER)  ==============//
        [HttpGet("internal-users")]
        public async Task<IActionResult> GetInternalUsers()
        {
            var admins = await _context.Users
                .Where(u => u.Role == "ADMIN" || u.Role == "MANAGER")
                .Select(u => new
                {
                    userId = u.UserID,
                    userName = u.UserName,
                    passwordHash = u.PasswordHash,
                    fullName = u.FullName,
                    role = u.Role,
                    createdAt = u.CreatedAt,
                    lastLoginAt = u.LastLoginAt
                })
                .ToListAsync();

            return Ok(admins);
        }
        //==============  6. API TẠO TÀI KHOẢN NỘI BỘ (ADMIN / MANAGER)  ==============//
        [HttpPost("internal-users")]
        public async Task<IActionResult> CreateInternalUser([FromBody] CreateInternalUserRequest request)
        {
            if (string.IsNullOrEmpty(request.UserName) || string.IsNullOrEmpty(request.PasswordHash))
            {
                return BadRequest(new { message = "Tài khoản và mật khẩu không được để trống!" });
            }
            // Xác định quyền người tạo
            var requester = await _context.Users.FindAsync(request.RequesterId);
            if (requester == null)
            {
                return Unauthorized(new { message = "Không xác định được người thực hiện!" });
            }

            var requesterRole = (requester.Role ?? "").ToUpper();
            if (requesterRole != "ADMIN" && requesterRole != "MANAGER")
            {
                return StatusCode(403, new { message = "Bạn không có quyền tạo tài khoản nội bộ!" });
            }

            var isExist = await _context.Users.AnyAsync(u => u.UserName == request.UserName);
            if (isExist)
            {
                return BadRequest(new { message = "Tên đăng nhập này đã tồn tại trên hệ thống!" });
            }

            // Chuẩn hóa role
            var role = (request.Role ?? "MANAGER").Trim().ToUpper();
            if (role != "ADMIN" && role != "MANAGER") role = "MANAGER";

            // ✅ QUY TẮC MỚI: MANAGER không được tạo tài khoản ADMIN
            if (requesterRole == "MANAGER" && role == "ADMIN")
            {
                return StatusCode(403, new { message = "Quản lý (MANAGER) không có quyền tạo tài khoản ADMIN!" });
            }

            try
            {
                var newUser = new User
                {
                    UserName = request.UserName,
                    PasswordHash = request.PasswordHash,
                    FullName = request.FullName,
                    Role = role,
                    IsAcive = true,
                    CreatedAt = DateTime.Now,
                    VendorID = null
                };

                _context.Users.Add(newUser);
                await _context.SaveChangesAsync();

                return Ok(new
                {
                    message = "Tạo tài khoản nội bộ thành công!",
                    userId = newUser.UserID
                });
            }
            catch (Exception ex)
            {
                var innerMsg = ex.InnerException != null ? ex.InnerException.Message : ex.Message;
                return StatusCode(500, new { message = "Lỗi khi tạo tài khoản: " + innerMsg });
            }
        }

        //============== 7. API CẬP NHẬT TÀI KHOẢN NỘI BỘ ==============//
        [HttpPut("internal-users/{id}")]
        public async Task<IActionResult> UpdateInternalUser(int id, [FromBody] UpdateInternalUserRequest request)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null)
            {
                return NotFound(new { message = "Không tìm thấy tài khoản cần cập nhật!" });
            }
            // Xác định quyền của người đang thao tác
            var requester = await _context.Users.FindAsync(request.RequesterId);
            if (requester == null)
            {
                return Unauthorized(new { message = "Không xác định được người thực hiện!" });
            }

            var requesterRole = (requester.Role ?? "").ToUpper();
            var targetRole = (user.Role ?? "").ToUpper();

            // Chỉ ADMIN và MANAGER mới được vào chức năng này
            if (requesterRole != "ADMIN" && requesterRole != "MANAGER")
            {
                return StatusCode(403, new { message = "Bạn không có quyền cập nhật tài khoản nội bộ!" });
            }

            // QUY TẮC: MANAGER không được sửa ADMIN
            if (requesterRole == "MANAGER" && targetRole == "ADMIN")
            {
                return StatusCode(403, new { message = "Quản lý (MANAGER) không có quyền chỉnh sửa tài khoản Quản trị viên (ADMIN)!" });
            }

            // ✅ QUY TẮC PHỤ: Không cho tự đổi role của chính mình
            if (requester.UserID == user.UserID && !string.IsNullOrWhiteSpace(request.Role))
            {
                var newRole = request.Role.Trim().ToUpper();
                if (newRole != targetRole)
                {
                    return BadRequest(new { message = "Bạn không thể tự thay đổi vai trò của chính mình!" });
                }
            }

            // Chỉ ADMIN/MANAGER mới là target hợp lệ
            if (targetRole != "ADMIN" && targetRole != "MANAGER")
            {
                return BadRequest(new { message = "Chỉ có thể cập nhật tài khoản nội bộ (ADMIN/MANAGER)!" });
            }

            if (!string.IsNullOrWhiteSpace(request.FullName))
                user.FullName = request.FullName;

            if (!string.IsNullOrWhiteSpace(request.Role))
            {
                var role = request.Role.Trim().ToUpper();
                if (role != "ADMIN" && role != "MANAGER") role = "MANAGER";

                // ✅ QUY TẮC PHỤ: MANAGER không được phong ai lên ADMIN
                if (requesterRole == "MANAGER" && role == "ADMIN")
                {
                    return StatusCode(403, new { message = "Quản lý (MANAGER) không có quyền cấp vai trò ADMIN!" });
                }

                user.Role = role;
            }

            if (!string.IsNullOrWhiteSpace(request.PasswordHash))
            {
                user.PasswordHash = request.PasswordHash;
            }

            await _context.SaveChangesAsync();
            return Ok(new { message = "Cập nhật tài khoản nội bộ thành công!" });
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
    public class ChangePasswordDto
    {
        public int UserId { get; set; }
        public string OldPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    public class CreateInternalUserRequest
    {
        public int RequesterId { get; set; }
        public string UserName { get; set; }
        public string PasswordHash { get; set; }
        public string FullName { get; set; }
        public string Role { get; set; }
    }

    public class UpdateInternalUserRequest
    {
        public int RequesterId { get; set; }
        public string FullName { get; set; }
        public string Role { get; set; }
        public string? PasswordHash { get; set; } // optional
    }
}
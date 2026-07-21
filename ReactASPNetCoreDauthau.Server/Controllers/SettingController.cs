using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ReactASPNetCoreDauthau.Server.Models;

namespace ReactASPNetCoreDauthau.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class SettingsController : Controller
    {
        private readonly ApplicationDbContext _context;
        public SettingsController(ApplicationDbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Setting điều chỉnh đường dẫn lưu file nhà thầu upload
        /// </summary>
        /// <returns></returns>
        
        // Lấy cấu hình đường dẫn hiện tại
        [HttpGet("upload-path")]
        public async Task<IActionResult> GetUploadPath()
        {
            var setting = await _context.SystemSettings.FirstOrDefaultAsync(s => s.SettingKey == "UploadDirectory");
            return Ok(new { path = setting?.SettingValue ?? @"wwwroot\uploads\proposals" });
        }

        // Lưu cấu hình đường dẫn mới
        [HttpPost("upload-path")]
        public async Task<IActionResult> UpdateUploadPath([FromBody] Dictionary<string, string> data)
        {
            if (!data.ContainsKey("path") || string.IsNullOrEmpty(data["path"]))
                return BadRequest(new { message = "Đường dẫn không được để trống!" });

            var setting = await _context.SystemSettings.FirstOrDefaultAsync(s => s.SettingKey == "UploadDirectory");
            if (setting == null)
            {
                setting = new SystemSetting { SettingKey = "UploadDirectory", SettingValue = data["path"] };
                _context.SystemSettings.Add(setting);
            }
            else
            {
                setting.SettingValue = data["path"];
            }

            await _context.SaveChangesAsync();
            return Ok(new { message = "Cập nhật đường dẫn lưu file thành công!" });
        }


        /// <summary>
        /// Setting điều chỉnh kích cỡ file upload 
        /// </summary>

        [HttpGet("file-size-limit")]
        public async Task<IActionResult> GetFileSizeLimit()
        {
            var setting = await _context.SystemSettings.FirstOrDefaultAsync(s => s.SettingKey == "MaxFileSizeMB");
            // Nếu chưa có thì mặc định là 25 MB
            int maxMB = setting != null ? int.Parse(setting.SettingValue) : 25;
            return Ok(new { maxFileSizeMB = maxMB });
        }

        [HttpPost("file-size-limit")]
        public async Task<IActionResult> SaveFileSizeLimit([FromBody] Dictionary<string, string> data)
        {
            if (!data.ContainsKey("maxFileSizeMB") || !int.TryParse(data["maxFileSizeMB"], out int maxMB) || maxMB <= 0)
            {
                return BadRequest(new { message = "Dung lượng tối đa không hợp lệ!" });
            }

            var setting = await _context.SystemSettings.FirstOrDefaultAsync(s => s.SettingKey == "MaxFileSizeMB");
            if (setting == null)
            {
                setting = new SystemSetting { SettingKey = "MaxFileSizeMB", SettingValue = maxMB.ToString() };
                _context.SystemSettings.Add(setting);
            }
            else
            {
                setting.SettingValue = maxMB.ToString();
            }

            await _context.SaveChangesAsync();
            return Ok(new { message = "Cập nhật giới hạn dung lượng file thành công!" });
        }

        public class UploadSettingsDto
        {
            public string Path { get; set; }
            public int MaxFileSizeMB { get; set; }
        }
    }
} 

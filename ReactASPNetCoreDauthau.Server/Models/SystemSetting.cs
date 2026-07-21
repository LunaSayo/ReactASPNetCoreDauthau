using System.ComponentModel.DataAnnotations;

namespace ReactASPNetCoreDauthau.Server.Models
{
    public class SystemSetting
    {
        [Key]
        public string SettingKey { get; set; } = null!;
        public string SettingValue { get; set; } = null!;
    }
}

using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ReactASPNetCoreDauthau.Server.Models
{
    [Table("Users")]
    public class User
    {
        [Key]
        public int UserID { get; set; }
        public string UserName { get; set; }
        public string PasswordHash { get; set; }
        public string FullName { get; set; }
        public string Role { get; set; }
        public int? VendorID { get; set; }         // ← nullable cho tài khoản nội bộ
        public bool IsAcive { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.Now;
        public DateTime? LastLoginAt { get; set; }

        [ForeignKey("VendorID")]
        public virtual Vendor Vendor { get; set; }

        // Navigation mới
        public virtual ICollection<Tender> CreatedTenders { get; set; } = new List<Tender>();
        public virtual ICollection<TenderPackage> CreatedPackages { get; set; } = new List<TenderPackage>();
        public virtual ICollection<TenderPackage> ApprovedPackages { get; set; } = new List<TenderPackage>();
    }
}
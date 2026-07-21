using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Numerics;
using System.Reflection;

namespace ReactASPNetCoreDauthau.Server.Models
{
    [Table("Users")]
    public class User
    {
        [Key]
        public int UserID { get; set; } // PK
        public string UserName { get; set; }
        public string PasswordHash { get; set; }
        public string FullName { get; set; }
        public string Role { get; set; }
        public int? VendorID { get; set; }
        public bool IsAcive { get; set; }

        [ForeignKey("VendorID")]
        public virtual Vendor Vendor { get; set; }
    }
}

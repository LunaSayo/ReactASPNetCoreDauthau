using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ReactASPNetCoreDauthau.Server.Models
{
    [Table("AuditLogs")]
    public class AuditLog
    {
        [Key]
        public int LogID { get; set; } // PK
        public string Action { get; set; }
        public int PerformedBy { get; set; }
        public DateTime ActionDate { get; set; }
        public string Detail { get; set; }

        [ForeignKey("PerformedBy")]
        public virtual User User { get; set; }


    }
}

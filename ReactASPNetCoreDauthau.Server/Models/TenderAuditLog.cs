using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ReactASPNetCoreDauthau.Server.Models
{
    /// <summary>
    /// Log chi tiết thao tác trên gói thầu / gói con.
    /// Khác với AuditLog cũ (log chung) — cái này chuyên cho module đấu thầu.
    /// </summary>
    [Table("TenderAuditLogs")]
    public class TenderAuditLog
    {
        [Key]
        public int LogID { get; set; }

        public int? TenderID { get; set; }
        public int? PackageID { get; set; }

        /// <summary>CREATE_TENDER, UPDATE_TENDER, PUBLISH_PACKAGE, APPROVE_PACKAGE...</summary>
        [Required]
        [MaxLength(50)]
        public string Action { get; set; }

        [MaxLength(1000)]
        public string? Description { get; set; }

        public string? OldValue { get; set; }       // JSON
        public string? NewValue { get; set; }       // JSON

        public int? PerformedBy { get; set; }

        [ForeignKey("PerformedBy")]
        public virtual User Performer { get; set; }

        [MaxLength(50)]
        public string? IPAddress { get; set; }

        public DateTime PerformedAt { get; set; } = DateTime.Now;

        [ForeignKey("TenderID")]
        public virtual Tender Tender { get; set; }

        [ForeignKey("PackageID")]
        public virtual TenderPackage Package { get; set; }
    }
}
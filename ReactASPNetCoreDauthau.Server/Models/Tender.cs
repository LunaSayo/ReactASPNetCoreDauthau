using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Security.Cryptography;

namespace ReactASPNetCoreDauthau.Server.Models
{
    [Table("Tenders")]
    public class Tender
    {
        [Key]
        public int TenderId { get; set; } // PK
        public string Title { get; set; }
        public string Description { get; set; }
        public DateTime PostedDate { get; set; }
        public DateTime Deadline { get; set; }
        public decimal Budget { get; set; }
        public int Status { get; set; }

        [MaxLength(50)]
        public string? TenderCode { get; set; }        // Mã hiển thị "GT-2025-001"
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public int? CreatedBy { get; set; }             // FK → Users

        [ForeignKey("CreatedBy")]
        public virtual User Creator { get; set; }

        // ============ NAVIGATION MỚI ============
        public virtual ICollection<Bid> Bids { get; set; } = new List<Bid>();
        public virtual ICollection<TenderPackage> Packages { get; set; } = new List<TenderPackage>();

    }
}

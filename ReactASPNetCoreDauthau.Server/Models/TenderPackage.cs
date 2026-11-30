using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ReactASPNetCoreDauthau.Server.Models
{
    /// <summary>
    /// GÓI THẦU CON (Lô) — đơn vị pháp lý để mời thầu, nhận hồ sơ, chọn nhà thầu.
    /// </summary>
    [Table("TenderPackages")]
    public class TenderPackage
    {
        [Key]
        public int PackageID { get; set; }

        // ============ FK → Gói thầu chính ============
        public int TenderID { get; set; }

        [ForeignKey("TenderID")]
        public virtual Tender Tender { get; set; }

        // ============ THÔNG TIN CƠ BẢN ============
        [MaxLength(50)]
        public string? PackageCode { get; set; }        // "GT-2025-001-L01"

        [Required]
        [MaxLength(500)]
        public string PackageName { get; set; }

        public string? Description { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal Budget { get; set; }

        public DateTime? BidClosingDate { get; set; }   // Hạn nộp hồ sơ
        public DateTime? BidOpeningDate { get; set; }   // Ngày mở thầu

        /// <summary>
        /// 0=DRAFT, 1=PUBLISHED, 2=OPEN, 3=CLOSED, 4=REVIEWING,
        /// 5=AWARDED, 6=CONTRACTED, 7=COMPLETED, 8=CANCELLED
        /// </summary>
        public int Status { get; set; } = 0;

        // ============ NGƯỜI DUYỆT (4 mắt) ============
        public int? ApprovedBy { get; set; }

        [ForeignKey("ApprovedBy")]
        public virtual User Approver { get; set; }

        public DateTime? ApprovedAt { get; set; }

        // ============ NHÀ THẦU TRÚNG ============
        public int? WinningBidID { get; set; }
        public int? WinningVendorID { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal? WinningAmount { get; set; }

        public DateTime? AwardedAt { get; set; }
        public DateTime? ContractSignedAt { get; set; }

        [ForeignKey("WinningVendorID")]
        public virtual Vendor WinningVendor { get; set; }

        // ============ NGƯỜI TẠO ============
        public int? CreatedBy { get; set; }

        [ForeignKey("CreatedBy")]
        public virtual User Creator { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.Now;
        public DateTime? UpdatedAt { get; set; }

        // ============ NAVIGATION ============
        public virtual ICollection<Bid> Bids { get; set; } = new List<Bid>();
        public virtual ICollection<TenderAuditLog> AuditLogs { get; set; } = new List<TenderAuditLog>();
    }
}
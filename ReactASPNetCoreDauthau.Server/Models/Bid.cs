using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ReactASPNetCoreDauthau.Server.Models
{
    [Table("Bids")]
    public class Bid
    {
        [Key]
        public int BidID { get; set; }
        public decimal BidAmount { get; set; }
        public string ProposalFileUrl { get; set; }
        public string? FileSize { get; set; }
        public DateTime SubmissionDate { get; set; }
        public string Note { get; set; }
        public bool IsSelected { get; set; }

        // ============ FK ============
        public int VendorID { get; set; }
        public int TenderID { get; set; }
        public int? PackageID { get; set; }     // ← Giữ cột mới

        // ============ NAVIGATION ============
        [ForeignKey("TenderID")]                 // ← CHỈ ĐỊNH RÕ FK NAME
        public virtual Tender Tender { get; set; }

        [ForeignKey("VendorID")]                 // ← CHỈ ĐỊNH RÕ FK NAME
        public virtual Vendor Vendor { get; set; }

        [ForeignKey("PackageID")]
        public virtual TenderPackage Package { get; set; }
    }
}
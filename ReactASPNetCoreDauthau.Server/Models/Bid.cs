using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ReactASPNetCoreDauthau.Server.Models
{
    [Table("Bids")]
    public class Bid
    {
        [Key]
        public int BidID { get; set; } // PK
        public decimal BidAmount { get; set; }
        public string ProposalFileUrl { get; set; }
        public string? FileSize { get; set; }
        public DateTime SubmissionDate { get; set; }
        public string Note { get; set; }
        public bool IsSelected { get; set; }
        public int VendorID { get; set; }
        public int TenderID { get; set; }

        [ForeignKey("TenderID")]
        public virtual Tender Tender { get; set; }

        [ForeignKey("VendorID")]
        public virtual Vendor Vendor { get; set; }
    }
}

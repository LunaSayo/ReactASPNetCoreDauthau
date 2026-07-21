using System.ComponentModel.DataAnnotations.Schema;
using System.Security.Cryptography;

namespace ReactASPNetCoreDauthau.Server.Models
{
    [Table("Tenders")]
    public class Tender
    {
        public int TenderId { get; set; } // PK
        public string Title { get; set; }
        public string Description { get; set; }
        public DateTime PostedDate { get; set; }
        public DateTime Deadline { get; set; }
        public decimal Budget { get; set; }
        public int Status { get; set; }

        public virtual ICollection<Bid> Bids { get; set; } = new List<Bid>();

    }
}

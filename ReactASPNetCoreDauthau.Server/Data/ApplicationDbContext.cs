using Microsoft.EntityFrameworkCore;
using ReactASPNetCoreDauthau.Server.Models;
using System.Reflection.Emit;
using ReactASPNetCoreDauthau.Server.Models; // Thay bằng namespace của bạn

public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options) { }

    // Khai báo các bảng dựa trên file DataDauThau.xlsx
    public DbSet<Tender> Tenders { get; set; }
    public DbSet<Vendor> Vendors { get; set; }
    public DbSet<User> Users { get; set; }
    public DbSet<Bid> Bids { get; set; }
    public DbSet<AuditLog> AuditLogs { get; set; }
    public DbSet<SystemSetting> SystemSettings { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Cấu hình các ràng buộc đặc biệt nếu cần (Ví dụ: thiết lập khóa ngoại)
        base.OnModelCreating(modelBuilder);
    }
}
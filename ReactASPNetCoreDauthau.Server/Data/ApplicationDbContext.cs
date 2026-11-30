using Microsoft.EntityFrameworkCore;
using ReactASPNetCoreDauthau.Server.Models;

public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options) { }

    // ============ DBSET CŨ ============
    public DbSet<Tender> Tenders { get; set; }
    public DbSet<Vendor> Vendors { get; set; }
    public DbSet<User> Users { get; set; }
    public DbSet<Bid> Bids { get; set; }
    public DbSet<AuditLog> AuditLogs { get; set; }
    public DbSet<SystemSetting> SystemSettings { get; set; }

    // ============ DBSET MỚI ============
    public DbSet<TenderPackage> TenderPackages { get; set; }
    public DbSet<TenderAuditLog> TenderAuditLogs { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // ============ USER ============
        modelBuilder.Entity<User>()
            .HasIndex(u => u.UserName)
            .IsUnique();

        modelBuilder.Entity<User>()
            .HasOne(u => u.Vendor)
            .WithMany()
            .HasForeignKey(u => u.VendorID)
            .OnDelete(DeleteBehavior.SetNull);

        // ============ TENDER ============
        modelBuilder.Entity<Tender>()
            .HasOne(t => t.Creator)
            .WithMany(u => u.CreatedTenders)
            .HasForeignKey(t => t.CreatedBy)
            .OnDelete(DeleteBehavior.SetNull);

        // ============ TENDER PACKAGE ============
        modelBuilder.Entity<TenderPackage>()
            .HasOne(p => p.Tender)
            .WithMany(t => t.Packages)
            .HasForeignKey(p => p.TenderID)
            .OnDelete(DeleteBehavior.Cascade);       // OK — chỉ có 1 đường

        modelBuilder.Entity<TenderPackage>()
            .HasOne(p => p.Creator)
            .WithMany(u => u.CreatedPackages)
            .HasForeignKey(p => p.CreatedBy)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<TenderPackage>()
            .HasOne(p => p.Approver)
            .WithMany(u => u.ApprovedPackages)
            .HasForeignKey(p => p.ApprovedBy)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<TenderPackage>()
            .HasOne(p => p.WinningVendor)
            .WithMany()
            .HasForeignKey(p => p.WinningVendorID)
            .OnDelete(DeleteBehavior.SetNull);

        // ============ BID — SỬA ĐỂ TRÁNH CASCADE PATH ============
        // Đường 1: Bids → TenderPackages (cascade) — GIỮ
        modelBuilder.Entity<Bid>()
            .HasOne(b => b.Package)
            .WithMany(p => p.Bids)
            .HasForeignKey(b => b.PackageID)
            .OnDelete(DeleteBehavior.Cascade);

        // Đường 2: Bids → Tenders — ĐỔI THÀNH NoAction
        modelBuilder.Entity<Bid>()
            .HasOne(b => b.Tender)
            .WithMany(t => t.Bids)
            .HasForeignKey(b => b.TenderID)
            .OnDelete(DeleteBehavior.NoAction);      // ← SỬA: Cascade → NoAction

        // Đường 3: Bids → Vendors — GIỮ
        modelBuilder.Entity<Bid>()
            .HasOne(b => b.Vendor)
            .WithMany()
            .HasForeignKey(b => b.VendorID)
            .OnDelete(DeleteBehavior.Cascade);

        // ============ TENDER AUDIT LOG — TRÁNH CASCADE PATH ============
        // Log vừa trỏ Tenders vừa TenderPackages → đều phải NoAction
        modelBuilder.Entity<TenderAuditLog>()
            .HasOne(l => l.Tender)
            .WithMany()
            .HasForeignKey(l => l.TenderID)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<TenderAuditLog>()
            .HasOne(l => l.Package)
            .WithMany(p => p.AuditLogs)
            .HasForeignKey(l => l.PackageID)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<TenderAuditLog>()
            .HasOne(l => l.Performer)
            .WithMany()
            .HasForeignKey(l => l.PerformedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }

}
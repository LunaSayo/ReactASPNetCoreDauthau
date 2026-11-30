import { DashboardOutlined, FileSearchOutlined, HomeOutlined, LoginOutlined, LogoutOutlined, UserAddOutlined, UserOutlined } from '@ant-design/icons';
import { Button, Layout, Space } from 'antd';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';

const { Header, Content, Footer } = Layout;

// Layout công khai: người dùng chưa đăng nhập vẫn xem được (trang chủ, tra cứu & xem chi tiết gói thầu).
// Chỉ khi thao tác cần quyền (ví dụ nộp hồ sơ) mới bị đưa sang /login.
export default function GuestLayout() {
    const navigate = useNavigate();
    const location = useLocation();
    const [user, setUser] = useState(null);

    useEffect(() => {
        const savedUser = localStorage.getItem('user');
        const loginTime = localStorage.getItem('loginTime');
        if (savedUser && loginTime) {
            const now = new Date().getTime();
            const fiveMinutes = 5 * 60 * 1000;
            if (now - parseInt(loginTime, 10) <= fiveMinutes) {
                setUser(JSON.parse(savedUser));
                return;
            }
        }
        setUser(null);
        // Chạy lại mỗi khi chuyển trang để cập nhật trạng thái đăng nhập/đăng xuất kịp thời
    }, [location.pathname]);

    const handleLogout = () => {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        localStorage.removeItem('loginTime');
        setUser(null);
        navigate('/');
    };

    const role = (user?.role || '').toUpperCase();
    const isAdminOrManager = role === 'ADMIN' || role === 'MANAGER';

    return (
        <Layout style={{ minHeight: '100vh' }}>
            <Header style={{ display: 'flex', alignItems: 'center', background: '#001529', padding: '0 24px' }}>
                <Link to="/" style={{ color: 'white', fontWeight: 'bold', fontSize: 18, marginRight: 32 }}>
                    HỆ THỐNG ĐẤU THẦU ĐIỆN TỬ
                </Link>

                <Space size="large" style={{ flex: 1 }}>
                    <Link to="/" style={{ color: 'rgba(255,255,255,0.85)' }}>
                        <HomeOutlined /> Trang chủ
                    </Link>
                    <Link to="/goi-thau" style={{ color: 'rgba(255,255,255,0.85)' }}>
                        <FileSearchOutlined /> Tra cứu gói thầu
                    </Link>
                </Space>

                {user ? (
                    <Space style={{ color: 'white' }}>
                        <UserOutlined /> Xin chào, {user.fullName || user.userName}
                        {isAdminOrManager && (
                            <Button type="link" icon={<DashboardOutlined />} onClick={() => navigate('/dashboard')}>
                                Trang quản trị
                            </Button>
                        )}
                        <Button type="link" danger icon={<LogoutOutlined />} onClick={handleLogout}>
                            Đăng xuất
                        </Button>
                    </Space>
                ) : (
                    <Space>
                        <Button type="text" style={{ color: 'white' }} icon={<UserAddOutlined />} onClick={() => navigate('/login?register=1')}>
                            Đăng ký nhà thầu
                        </Button>
                        <Button type="primary" icon={<LoginOutlined />} onClick={() => navigate('/login')}>
                            Đăng nhập
                        </Button>
                    </Space>
                )}
            </Header>

            <Content>
                <Outlet />
            </Content>

            <Footer style={{ textAlign: 'center', color: '#8c8c8c' }}>
                © {new Date().getFullYear()} Hệ Thống Đấu Thầu Điện Tử. Mọi quyền được bảo lưu.
            </Footer>
        </Layout>
    );
}

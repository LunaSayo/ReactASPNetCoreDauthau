import { LoginOutlined, UserAddOutlined } from '@ant-design/icons';
import { Button, Card, Col, Form, Input, Modal, Row, message } from 'antd';
import axios from 'axios';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

// Trang đăng nhập / đăng ký công khai.
// Chỉ được điều hướng tới khi người dùng bấm "Đăng nhập" hoặc bấm "Nộp hồ sơ thầu" mà chưa đăng nhập.
// Sau khi đăng nhập: Admin/Manager -> /dashboard, Vendor -> quay lại trang trước đó (redirect) hoặc /goi-thau.
export default function LoginPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const redirectTo = searchParams.get('redirect');

    const [loading, setLoading] = useState(false);
    const [isRegisterMode, setIsRegisterMode] = useState(searchParams.get('register') === '1');
    const [registerForm] = Form.useForm();

    // Nếu đã đăng nhập sẵn (còn phiên), điều hướng thẳng đi luôn, khỏi hiện lại form đăng nhập
    useEffect(() => {
        const savedUser = localStorage.getItem('user');
        const loginTime = localStorage.getItem('loginTime');
        if (savedUser && loginTime) {
            const now = new Date().getTime();
            const fiveMinutes = 5 * 60 * 1000;
            if (now - parseInt(loginTime, 10) <= fiveMinutes) {
                const userData = JSON.parse(savedUser);
                const role = (userData.role || '').toUpperCase();
                if (role === 'ADMIN' || role === 'MANAGER') {
                    navigate('/dashboard', { replace: true });
                } else {
                    navigate(redirectTo || '/goi-thau', { replace: true });
                }
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    //====================[ XỬ LÝ ĐĂNG NHẬP ]====================//
    const handleLogin = async (values) => {
        try {
            setLoading(true);
            const response = await axios.post("https://localhost:7010/api/Users/login", {
                userName: values.username,
                passwordHash: values.password
            });

            const userData = response.data.user || response.data;
            const token = response.data.token;

            localStorage.setItem('user', JSON.stringify(userData));
            if (token) localStorage.setItem('token', token);
            localStorage.setItem('loginTime', new Date().getTime().toString());

            if (token) {
                axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            }

            message.success(`Chào mừng ${userData.fullName || userData.userName} đã quay trở lại!`);

            const role = (userData.role || '').toUpperCase();
            if (role === 'ADMIN' || role === 'MANAGER') {
                navigate('/dashboard', { replace: true });
            } else {
                navigate(redirectTo || '/goi-thau', { replace: true });
            }
        } catch (error) {
            console.error("Lỗi đăng nhập:", error);
            const errorMsg = error.response?.data?.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại tài khoản/mật khẩu!";
            message.error(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    //====================[ XỬ LÝ ĐĂNG KÝ ]====================//
    const onRegister = async (values) => {
        try {
            const registerData = {
                userName: values.username,
                passwordHash: values.password,
                fullName: values.fullName,
                companyName: values.companyName,
                taxCode: values.taxCode,
                email: values.email,
                phone: values.phone,
                address: values.address
            };
            const res = await axios.post('https://localhost:7010/api/Users/register', registerData);
            message.success(res.data.message || "Đăng ký thành công! Vui lòng đăng nhập.");
            setIsRegisterMode(false);
            registerForm.resetFields();
        } catch (error) {
            console.error(error);
            message.error(error.response?.data?.message || "Đăng ký thất bại!");
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', width: '100%', backgroundColor: '#f0f2f5' }}>
            <div style={{ marginBottom: 16 }}>
                <Link to="/" style={{ color: '#1890ff', fontWeight: 500 }}>&larr; Quay về trang chủ</Link>
            </div>

            <Card title={<span><LoginOutlined /> ĐĂNG NHẬP HỆ THỐNG ĐẤU THẦU</span>} style={{ width: 400, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                {redirectTo && (
                    <div style={{ marginBottom: 16, padding: '8px 12px', background: '#fffbe6', border: '1px solid #ffe58f', borderRadius: 4, fontSize: 13 }}>
                        Vui lòng đăng nhập để tiếp tục nộp hồ sơ dự thầu.
                    </div>
                )}
                <Form layout="vertical" onFinish={handleLogin}>
                    <Form.Item label="Tên đăng nhập" name="username" rules={[{ required: true, message: 'Vui lòng nhập tài khoản!' }]}>
                        <Input placeholder="Nhập 'admin' hoặc tài khoản nhà thầu..." />
                    </Form.Item>
                    <Form.Item label="Mật khẩu" name="password" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}>
                        <Input.Password placeholder="Nhập mật khẩu..." />
                    </Form.Item>

                    <Button type="primary" htmlType="submit" block size="large" loading={loading}>Đăng Nhập</Button>

                    <div style={{ marginTop: 15, textAlign: 'center' }}>
                        Chưa có tài khoản nhà thầu?{' '}
                        <Button type="link" onClick={() => setIsRegisterMode(true)}>
                            Đăng ký tham gia
                        </Button>
                    </div>
                </Form>
            </Card>

            <Modal
                title={<span><UserAddOutlined /> ĐĂNG KÝ TÀI KHOẢN & HỒ SƠ NĂNG LỰC NHÀ THẦU </span>}
                open={isRegisterMode}
                onCancel={() => {
                    setIsRegisterMode(false);
                    registerForm.resetFields();
                }}
                footer={null}
                width={650}
            >
                <Form form={registerForm} layout="vertical" onFinish={onRegister}>
                    <div style={{ fontWeight: 'bold', marginBottom: 12, color: '#1890ff', borderBottom: '1px solid #e8e8e8', paddingBottom: 5 }}>
                        I. THÔNG TIN TÀI KHOẢN ĐĂNG NHẬP
                    </div>
                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item label="Tên đăng nhập (Username)" name="username" rules={[{ required: true, message: 'Vui lòng nhập tài khoản!' }]}>
                                <Input placeholder="Tên viết liền không dấu (vd: ncc_xyz)" />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item label="Mật khẩu bảo mật" name="password" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}>
                                <Input.Password placeholder="Nhập mật khẩu..." />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Form.Item label="Họ và tên người đại diện liên hệ" name="fullName" rules={[{ required: true, message: 'Vui lòng nhập họ tên người đại diện!' }]}>
                        <Input placeholder="Ví dụ: Nguyễn Văn A" />
                    </Form.Item>

                    <div style={{ fontWeight: 'bold', marginTop: 15, marginBottom: 12, color: '#1890ff', borderBottom: '1px solid #e8e8e8', paddingBottom: 5 }}>
                        II. THÔNG TIN CHI TIẾT DOANH NGHIỆP / CÔNG TY
                    </div>
                    <Form.Item label="Tên đầy đủ của Công ty / Nhà thầu" name="companyName" rules={[{ required: true, message: 'Vui lòng nhập tên công ty!' }]}>
                        <Input placeholder="Ví dụ: Công ty Cổ Phần Thiết Bị và Xây Dựng XYZ" />
                    </Form.Item>

                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item label="Mã số thuế công ty (Tax Code)" name="taxCode" rules={[{ required: true, message: 'Vui lòng nhập mã số thuế!' }]}>
                                <Input placeholder="Nhập số MST..." />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item label="Số điện thoại liên hệ" name="phone" rules={[{ required: true, message: 'Vui lòng nhập số điện thoại!' }]}>
                                <Input placeholder="Nhập số điện thoại bàn hoặc di động..." />
                            </Form.Item>
                        </Col>
                    </Row>

                    <Form.Item
                        label="Email nhận hồ sơ mời thầu / báo trúng thầu"
                        name="email"
                        rules={[
                            { required: true, message: 'Vui lòng nhập email!' },
                            { type: 'email', message: 'Định dạng email không đúng!' }
                        ]}
                    >
                        <Input placeholder="Ví dụ: contact@xyz.com" />
                    </Form.Item>

                    <Form.Item label="Địa chỉ trụ sở chính đăng ký kinh doanh" name="address" rules={[{ required: true, message: 'Vui lòng nhập địa chỉ trụ sở!' }]}>
                        <Input.TextArea rows={2} placeholder="Ghi cụ thể số nhà, tên đường, quận/huyện, tỉnh thành..." />
                    </Form.Item>

                    <Form.Item style={{ textAlign: 'right', marginBottom: 0, marginTop: 20 }}>
                        <Button style={{ marginRight: 8 }} onClick={() => setIsRegisterMode(false)}>
                            Hủy bỏ
                        </Button>
                        <Button type="primary" htmlType="submit" size="large" style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}>
                            Xác Nhận Đăng Ký Hồ Sơ
                        </Button>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
}

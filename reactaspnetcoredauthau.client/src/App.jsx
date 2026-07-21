import { DownloadOutlined, FileTextOutlined, HistoryOutlined, InboxOutlined, LoginOutlined, PlusOutlined, UserAddOutlined, UserOutlined, SettingOutlined } from '@ant-design/icons';
import { Button, Card, Col, Form, Input, Layout, Modal, Row, Space, Table, Upload, message, Menu } from 'antd';
import axios from 'axios';
import { useEffect, useState } from 'react';

const { Header, Content } = Layout;
const { Dragger } = Upload;

export default function App() {

    //===============[ Đăng nhập | Đăng ký ]==============//
    const [user, setUser] = useState(null);
    const [tenders, setTenders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isRegisterMode, setIsRegisterMode] = useState(false);

    //===============[ Xem lịch sử đấu thầu ]==============//
    const [isTenderModalOpen, setIsTenderModalOpen] = useState(false);
    const [isBidModalOpen, setIsBidModalOpen] = useState(false);
    const [selectedTender, setSelectedTender] = useState(null);
    const [fileList, setFileList] = useState([]);

    //===============[ Xem lịch sử đấu thầu ]==============//
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [latestBidsData, setLatestBidsData] = useState([]);
    const [bidHistoryData, setBidHistoryData] = useState([]);
    const [selectedVendorName, setSelectedVendorName] = useState("");

    //===============[ Admin Setting ]==============//
    const [currentPath, setCurrentPath] = useState("");       // Chọn đường dẫn lưu file người dùng đăng tải (mặc định rỗng)
    const [maxFileSize, setMaxFileSize] = useState(25);       // Thêm state lưu dung lượng file tối đa (mặc định 25)

    //===============[ GUI ]==============//
    const [tenderForm] = Form.useForm();
    const [bidForm] = Form.useForm();
    const [registerForm] = Form.useForm();
    const [configForm] = Form.useForm();


    //===============[ Side bar ]==============//
    const [adminMenuKey, setAdminMenuKey] = useState('packages');

     
    // ==================== Lấy danh sách gói thầu ==================== //
    //#region Lấy danh sách gói thầu
    const fetchTenders = async () => {
        setLoading(true);
        try {
            const response = await axios.get("https://localhost:7010/api/Tenders/latest");
            setTenders(response.data);
        } catch (error) {
            console.error("Lỗi khi tải danh sách gói thầu:", error);
            message.error("Không thể tải danh sách gói thầu!");
        } finally {
            setLoading(false);
        }
    };
    
    useEffect(() => {
        const startFetching = async () => {
            await fetchTenders();
            try {
                const resSize = await axios.get("https://localhost:7010/api/Settings/file-size-limit");
                setMaxFileSize(resSize.data.maxFileSizeMB);
            } catch (e) {
                console.error("Không lấy được dung lượng file mặc định", e);
            }
        };
        startFetching();
    }, []);
    //#endregion
    // ==================== Lấy thông tin cấu hình hệ thống ==================== //
    //#region Lấy thông tin cấu hình hệ thống
    const handleOpenConfigModal = async () => {
        try {
            const response = await axios.get("https://localhost:7010/api/Settings/upload-path");
            const resSize = await axios.get("https://localhost:7010/api/Settings/file-size-limit");
            setCurrentPath(response.data.path);
            setMaxFileSize(resSize.data.maxFileSizeMB);
            configForm.setFieldsValue({
                path: response.data.path,
                maxFileSizeMB: resSize.data.maxFileSizeMB
            });
        } catch (error) {
            console.error(error);
            const errorMsg = error.response?.data?.message || "Không thể lấy thông tin đường dẫn!";
            message.error(errorMsg);
        }
    };
    //#endregion
    // ==================== Lưu cấu hình hệ thống ==================== //
    //#region Lưu setting cấu hình hệ thống
    const onSaveConfig = async (values) => {
        try {
            await axios.post("https://localhost:7010/api/Settings/upload-path", { path: values.path });           
            await axios.post("https://localhost:7010/api/Settings/file-size-limit", { maxFileSizeMB: String(values.maxFileSizeMB) });
            setCurrentPath(values.path);
            setMaxFileSize(values.maxFileSizeMB);
            message.success("Cấu hình vị trí lưu file mới thành công!");
        } catch (error) {
            console.error(error);
            message.error("Lỗi khi lưu cấu hình!");
        }
    };
    //#endregion
    // ==================== XỬ LÝ ĐĂNG NHẬP ====================
    //#region Xử lý đăng nhập
    const onLogin = async (values) => {
        try {
            const loginData = {
                userName: values.username,
                passwordHash: values.password,
                fullName: values.fullName
            };
            const res = await axios.post('https://localhost:7010/api/Users/login', loginData);
            setUser(res.data);
            message.success(`Chào mừng ${res.data.fullName} đã quay trở lại!`);
        } catch (error) {
            console.error(error);
            const errorMsg = error.response?.data?.message || "Đăng nhập thất bại!";
            message.error(errorMsg);
        }
    };
    //#endregion
    // ==================== XỬ LÝ ĐĂNG KÝ ====================
    //#region Xử lý đăng ký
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
            message.success(res.data.message || "Đăng ký thành công!");
            setIsRegisterMode(false);
            registerForm.resetFields();
        } catch (error) {
            console.error(error);
            message.error(error.response?.data?.message || "Đăng ký thất bại!");
        }
    };
    //#endregion
    // ==================== ADMIN: XỬ LÝ TẠO GÓI THẦU MỚI ====================
    //#region Xử lý tạo gói thầu mới
    const onCreateTender = async (values) => {
        try {
            const tenderData = {
                title: values.title,
                description: values.description,
                budget: Number(values.budget),
                deadline: values.deadline ? values.deadline : null
            };
            await axios.post('https://localhost:7010/api/Tenders', tenderData);
            message.success("Tạo gói thầu thành công!");
            setIsTenderModalOpen(false);
            tenderForm.resetFields();
            fetchTenders();
        } catch (error) {
            console.error(error);
            message.error("Lỗi khi tạo gói thầu!");
        }
    };
    //#endregion
    // ==================== ADMIN: XỬ LÝ MỞ XEM DANH SÁCH VENDOR NỘP THẦU ====================
    //#region Xử lý xem danh sách vendor nộp thầu
    const handleOpenBidsModal = async (tenderRecord) => {
        const tenderId = tenderRecord?.tenderID ?? tenderRecord?.tenderId ?? tenderRecord?.TenderId ?? tenderRecord?.id;

        if (!tenderId || isNaN(Number(tenderId))) {
            console.error("Dữ liệu dòng thầu bị thiếu ID:", tenderRecord);
            message.error("Lỗi: Không tìm thấy Mã gói thầu hợp lệ!");
            return;
        }

        try {
            const response = await axios.get(`https://localhost:7010/api/Bids/tender/${Number(tenderId)}/latest`);
            setLatestBidsData(response.data);
            setSelectedTender(tenderRecord);
            setIsBidModalOpen(true);
        } catch (error) {
            console.error("Lỗi khi lấy danh sách hồ sơ mới nhất:", error);
            message.error("Không thể tải danh sách nộp thầu mới nhất!");
        }
    };
    //#endregion
    // ==================== ADMIN: XỬ LÝ XEM LỊCH SỬ THAY ĐỔI TRONG GÓI THẦU ====================
    //#region Xử lý mở xem lịch sử thay đổi trong gói thầu
    const handleOpenHistory = async (tenderId, vendorId, companyName) => {
        if (!tenderId || isNaN(Number(tenderId))) {
            message.error("Lỗi: Mã gói thầu gửi lên lịch sử không hợp lệ!");
            return;
        }
        if (!vendorId || isNaN(Number(vendorId))) {
            message.error("Lỗi: Mã nhà thầu gửi lên lịch sử không hợp lệ!");
            return;
        }

        try {
            setSelectedVendorName(companyName);
            const response = await axios.get(`https://localhost:7010/api/Bids/tender/${Number(tenderId)}/vendor/${Number(vendorId)}/history`);
            setBidHistoryData(response.data);
            setIsHistoryModalOpen(true);
        } catch (error) {
            console.error(error);
            message.error("Không thể tải lịch sử sửa đổi của nhà thầu này!");
        }
    };
    //#endregion
    // ==================== VENDOR: NỘP HỒ SƠ THẦU ====================
    //#region Nộp hồ sơ thầu
    const onSubmitedBid = async (values) => {
        const tId = selectedTender?.tenderID ?? selectedTender?.tenderId ?? selectedTender?.TenderId ?? selectedTender?.id;
        const vId = user?.vendorId ?? user?.vendorID ?? user?.VendorId ?? user?.id;

        if (!tId || !vId) {
            message.error(`Lỗi xác thực định danh: Mã gói thầu hoặc Nhà thầu trống!`);
            return;
        }

        const formData = new FormData();
        formData.append("tenderId", Number(tId));
        formData.append("vendorId", Number(vId));
        formData.append("bidAmount", Number(values.bidAmount));
        formData.append("note", values.note || "");

        if (fileList.length > 0) {
            const fileObj = fileList[0].originFileObj || fileList[0];
            formData.append("proposalFile", fileObj);
        }

        setLoading(true);
        try {
            const response = await axios.post('https://localhost:7010/api/Bids', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            });

            message.success(response.data?.message || "Nộp hồ sơ thầu thành công!");
            setIsBidModalOpen(false);
            bidForm.resetFields();
            setFileList([]);
            fetchTenders();
        } catch (error) {
            console.error(error);
            const errMsg = error.response?.data?.message || "Lỗi dữ liệu đầu vào hoặc vượt quá ngân sách trần (400 Bad Request)!";
            message.error(errMsg);
        } finally {
            setLoading(false);
        }
    };

    // Hàm chuyển đổi Byte > MB/KB
    const formatFileSize = (bytes) => {
        if (!bytes) return '0.00 MB';
        const megabytes = bytes / (1024 * 1024);
        return `${megabytes.toFixed(2)} MB`;
    };
    //#endregion
    // ==================== UI 1: ĐĂNG NHẬP / ĐĂNG KÝ ====================
    //#region UI đăng nhập, đăng ký
    if (!user) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', width: '100%', backgroundColor: '#f0f2f5' }}>
                <style>{`               
                    /* Đè trực tiếp lên ID root bất chấp nó nằm ở file CSS nào */
                    #root {
                    width: 100% !important;
                    max-width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    display: flex !important;
                    flex-direction: column !important;
                    min-height: 100vh !important;
                `} </style>
                <Card title={<span><LoginOutlined /> ĐĂNG NHẬP HỆ THỐNG ĐẤU THẦU</span>} style={{ width: 400, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                    <Form layout="vertical" onFinish={onLogin}>
                        <Form.Item label="Tên đăng nhập" name="username" rules={[{ required: true, message: 'Vui lòng nhập tài khoản!' }]}>
                            <Input placeholder="Nhập 'admin' hoặc tài khoản nhà thầu..." />
                        </Form.Item>
                        <Form.Item label="Mật khẩu" name="password" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}>
                            <Input.Password placeholder="Nhập mật khẩu..." />
                        </Form.Item>

                        <Button type="primary" htmlType="submit" block size="large">Đăng Nhập</Button>

                        <div style={{ marginTop: 15, textAlign: 'center' }}>
                            Chưa có tài khoản nhà thầu?{' '}
                            <Button type="link" onClick={() => setIsRegisterMode(true)}>
                                Đăng ký tham gia
                            </Button>
                        </div>
                    </Form>
                </Card>

                <Modal
                    title={<span><UserAddOutlined /> ĐĂNG KÝ TÀI KHOẢN & HỒ SƠ NĂNG LỰC NHÀ THẦU</span>}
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
                            <Button style={{ marginRight: 8 }} onClick={() => setIsRegisterMode(true)}>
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
    //#endregion
    // ==================== UI 2: GIAO DIỆN ADMIN (BÊN MỜI THẦU) ====================
    //#region UI ADMIN
    if (user.role === 'Admin') {
        const adminColumns = [
            { title: 'Mã gói', dataIndex: 'tenderID', key: 'tenderID', render: (text, record) => text || record.tenderId || record.TenderId },
            { title: 'Tên gói thầu', dataIndex: 'title', key: 'title' },
            { title: 'Ngân sách', dataIndex: 'budget', key: 'budget', render: (val) => `${val?.toLocaleString()} VNĐ` },
            { title: 'Ngày đăng', dataIndex: 'postedDate', key: 'postDate', render: (date) => date ? new Date(date).toLocaleDateString() : 'Chưa rõ' },
            { title: 'Hạn nộp thầu', dataIndex: 'deadline', key: 'deadline', render: (date) => date ? new Date(date).toLocaleDateString() : 'Chưa có' },
            {
                title: 'Trạng thái',
                dataIndex: 'status',
                key: 'status',
                render: (status) => status === 1 ? (
                    <span style={{ color: '#52c41a', fontWeight: 'bold' }}>Đang mở thầu</span>
                ) : (
                    <span style={{ color: '#f5222d' }}>Đã đóng / Tạm ẩn</span>
                )
            },
            {
                title: 'Số lượng hồ sơ',
                key: 'bidsCount',
                align: 'center',
                render: (_, record) => {
                    const count = record.bidsCount ?? record.BidsCount ?? (Array.isArray(record.bids) ? record.bids.length : 0);
                    return <strong style={{ color: count > 0 ? '#1890ff' : '#bfbfbf' }}>{count}</strong>;
                }
            },
            {
                title: 'Hành động',
                key: 'action',
                render: (_, record) => (
                    <Button type="primary" ghost size="small" onClick={() => handleOpenBidsModal(record)}>
                        Xem chi tiết
                    </Button>
                ),
            },
        ];

        return (
            <Layout style={{ minHeight: '100vh' }}>
                <style>{`         
                    #root {
                    width: 100% !important;    
                    margin: 0 !important;
                    padding: 0 !important;
                    display: flex !important;
                    flex-direction: column !important;
                    min-height: 100vh !important;
                `} </style>
                <Header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#001529', padding: '0 20px' }}>
                    <div style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>
                        HỆ THỐNG QUẢN LÝ (ADMIN)
                    </div>
                    <Space style={{ color: 'white' }}>
                        <UserOutlined /> Xin chào, {user.fullName} | <Button type="link" danger onClick={() => setUser(null)}>Đăng xuất</Button>
                    </Space>
                </Header>

                <Layout>
                    <Layout.Sider width={260} theme="light" style={{ borderRight: '1px solid #f0f0f0' }}>
                        <Menu
                            mode="inline"
                            selectedKeys={[adminMenuKey || 'packages']}
                            onClick={(e) => {
                                setAdminMenuKey(e.key);
                                if (e.key === 'settings') {
                                    handleOpenConfigModal();
                                }
                            }}
                            style={{ height: '100%', paddingTop: 10 }}
                            items={[
                                { key: 'packages', icon: <FileTextOutlined />, label: 'Quản lý Gói thầu / Hồ sơ' },
                                { key: 'settings', icon: <SettingOutlined />, label: 'Cấu hình Hệ thống' }
                            ]}
                        />
                    </Layout.Sider>

                    <Layout style={{ padding: '30px' }}>
                        <Content style={{ background: '#fff', padding: 24, margin: 0, minHeight: 280, borderRadius: 8 }}>

                            {adminMenuKey === 'packages' && (
                                <div>
                                    <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between' }}>
                                        <h2 style={{ color: 'black' }}>Danh Sách Gói Thầu Đang Mời Thầu</h2>
                                        <Button type="primary" icon={<PlusOutlined />} size="large" onClick={() => setIsTenderModalOpen(true)}>
                                            Tạo Gói Thầu Mới
                                        </Button>
                                    </div>

                                    <Table
                                        dataSource={tenders}
                                        columns={adminColumns}
                                        rowKey={(record) => record.tenderID || record.tenderId || record.TenderId}
                                        loading={loading}
                                    />

                                    {/* ---- MODAL XEM DANH SÁCH NHÀ THẦU ĐÃ NỘP HỒ SƠ ---- */}
                                    <Modal
                                        title={`DANH SÁCH HỒ SƠ THẦU: ${selectedTender?.title || ''}`}
                                        open={isBidModalOpen}
                                        onCancel={() => setIsBidModalOpen(false)}
                                        width={900}
                                        footer={[
                                            <Button key="close" onClick={() => setIsBidModalOpen(false)}>Đóng lại</Button>
                                        ]}
                                    >
                                        <Table
                                            dataSource={latestBidsData}
                                            rowKey={(record) => record.bidID || record.bidId}
                                            columns={[
                                                { title: 'Mã hồ sơ', dataIndex: 'bidId', key: 'bidId', render: (text, rec) => text || rec.bidID },
                                                {
                                                    title: 'Tên nhà thầu', dataIndex: 'companyName',
                                                    render: (text, rec) => <span style={{ fontWeight: '500', color: '#1890ff' }}>{text || `Nhà thầu số ${rec.vendorId || rec.vendorID}`}</span>
                                                },
                                                { title: 'Số lần nộp thầu', dataIndex: 'totalSubmissions', render: (val) => <span style={{ fontWeight: 'bold', color: '#1d39c4' }}>{val ?? 1} lần</span> },
                                                { title: 'Giá chào thầu', dataIndex: 'bidAmount', key: 'bidAmount', render: (val) => <span style={{ color: '#cf1322', fontWeight: 'bold' }}>{val?.toLocaleString()} VNĐ</span> },
                                                { title: 'Ngày nộp', dataIndex: 'submissionDate', key: 'submissionDate', render: (date) => date ? new Date(date).toLocaleString() : 'Chưa rõ' },
                                                { title: 'Ghi chú', dataIndex: 'note', key: 'note' },
                                                {
                                                    title: 'Kết quả', dataIndex: 'isSelected', key: 'isSelected', render: (isSelected) => isSelected ? (
                                                        <span style={{ color: '#52c41a', fontWeight: 'bold' }}>Trúng thầu 🌟</span>) : (
                                                        <span style={{ color: '#bfbfbf' }}>Đang xét duyệt</span>)
                                                },
                                                {
                                                    title: 'Hành động',
                                                    key: 'history_action',
                                                    render: (_, record) => {
                                                        const currentTenderId = selectedTender?.tenderID ?? selectedTender?.tenderId ?? selectedTender?.TenderId;
                                                        const currentVendorId = record?.vendorId ?? record?.vendorID ?? record?.VendorId;
                                                        const currentCompanyName = record?.companyName || `Nhà thầu số ${currentVendorId}`;
                                                        return (
                                                            <Space>
                                                                <Button
                                                                    type="default"
                                                                    icon={<HistoryOutlined />}
                                                                    size="small"
                                                                    onClick={() => handleOpenHistory(currentTenderId, currentVendorId, currentCompanyName)}
                                                                >
                                                                    Xem lịch sử
                                                                </Button>
                                                            </Space>
                                                        );
                                                    }
                                                }
                                            ]}
                                            pagination={{ pageSize: 5 }}
                                        />
                                    </Modal>

                                    {/* ---- MODAL HIỂN THỊ CHI TIẾT LỊCH SỬ SỬA ĐỔI ĐỐI TÁC ---- */}
                                    <Modal
                                        title={<span style={{ color: '#096dd9' }}><HistoryOutlined /> LỊCH SỬ SỬA ĐỔI HỒ SƠ: {selectedVendorName}</span>}
                                        open={isHistoryModalOpen}
                                        onCancel={() => setIsHistoryModalOpen(false)}
                                        footer={[
                                            <Button key="close" type="primary" onClick={() => setIsHistoryModalOpen(false)}>Đóng lại</Button>
                                        ]}
                                        width={750}
                                    >
                                        <Table
                                            dataSource={bidHistoryData}
                                            rowKey={(record) => record.bidID || record.bidId}
                                            pagination={{ pageSize: 5 }}
                                            size="small"
                                            columns={[
                                                { title: 'Lần nộp', key: 'index', render: (text, record, index) => `Lần ${bidHistoryData.length - index}`, width: 90 },
                                                { title: 'Giá chào thầu cũ', dataIndex: 'bidAmount', key: 'bidAmount', render: (val) => <span style={{ fontWeight: 'bold', color: '#cf1322' }}>{val?.toLocaleString()} VNĐ</span> },
                                                { title: 'Thời gian lưu vết', dataIndex: 'submissionDate', key: 'submissionDate', render: (text) => <span style={{ color: '#8c8c8c' }}>{text ? new Date(text).toLocaleString() : ''}</span> },
                                                { title: 'Ghi chú kỹ thuật', dataIndex: 'note', key: 'note', render: (text) => text || <span style={{ color: '#bfbfbf', fontSize: 12 }}>Không ghi chú</span> },
                                                {
                                                    title: 'File đính kèm',
                                                    dataIndex: 'proposalFileUrl',
                                                    key: 'proposalFileUrl',
                                                    render: (text) => text ? (
                                                        <Button type="link" icon={<DownloadOutlined />} href={`https://localhost:7010${text}`} target="_blank">
                                                            Tải hồ sơ
                                                        </Button>
                                                    ) : <span style={{ color: '#bfbfbf' }}>Không có file</span>
                                                }
                                            ]}
                                        />
                                    </Modal>

                                    {/* ---- MODAL THÊM MỚI GÓI THẦU ---- */}
                                    <Modal title="TẠO GÓI THẦU MỚI" open={isTenderModalOpen} onCancel={() => setIsTenderModalOpen(false)} footer={null}>
                                        <Form form={tenderForm} layout="vertical" onFinish={onCreateTender}>
                                            <Form.Item label="Tên gói thầu" name="title" rules={[{ required: true, message: 'Vui lòng nhập tên gói thầu!' }]}>
                                                <Input placeholder="Nhập tên gói thầu..." />
                                            </Form.Item>
                                            <Form.Item label="Mô tả chi tiết" name="description" rules={[{ required: true, message: 'Vui lòng nhập mô tả!' }]}>
                                                <Input.TextArea rows={4} placeholder="Nhập yêu cầu kĩ thuật..." />
                                            </Form.Item>
                                            <Form.Item label="Ngân sách gói thầu (VNĐ)" name="budget" rules={[{ required: true, message: 'Vui lòng nhập ngân sách!' }]}>
                                                <Input type="number" placeholder="Ví dụ: 500000000" />
                                            </Form.Item>
                                            <Form.Item label="Hạn nộp hồ sơ" name="deadline" rules={[{ required: true, message: 'Vui lòng chọn hạn nộp!' }]}>
                                                <Input type="date" />
                                            </Form.Item>
                                            <Button type="primary" htmlType="submit" block size="large">Phát Hành Gói Thầu</Button>
                                        </Form>
                                    </Modal>
                                </div>
                            )}

                            {/* TÁP 2: CẤU HÌNH HỆ THỐNG */}
                            {adminMenuKey === 'settings' && (
                                <div>
                                    <h2 style={{ marginBottom: 20 }}><SettingOutlined /> Cấu Hình Hệ Thống</h2>
                                    <hr style={{ border: '0.5px solid #f0f0f0', marginBottom: 24 }} />

                                    <div style={{ maxWidth: 650 }}>
                                        <div style={{ marginBottom: 15, padding: '12px 15px', background: '#e6f7ff', border: '1px solid #91d5ff', borderRadius: 4 }}>
                                            <div style={{ marginBottom: 5 }}>
                                                <strong>Đường dẫn lưu tài liệu:</strong> <code style={{ color: '#c41d7f' }}>{currentPath || "Chưa cấu hình..."}</code>
                                            </div>
                                            <div>
                                                <strong>Dung lượng file tối đa:</strong> <code style={{ color: '#fa8c16' }}>{maxFileSize} MB</code>
                                            </div>
                                        </div>

                                        <Form form={configForm} layout="vertical" onFinish={onSaveConfig}>
                                            <Form.Item
                                                label="Thay đổi đường dẫn thư mục lưu file mới"
                                                name="path"
                                                rules={[{ required: true, message: 'Vui lòng điền đường dẫn thư mục!' }]}
                                            >
                                                <Input placeholder="Ví dụ: D:\DuAnDauThau\Uploads" size="large" />
                                            </Form.Item>

                                            {/* 🔥 THÊM Ô CẤU HÌNH DUNG LƯỢNG FILE */}
                                            <Form.Item
                                                label="Giới hạn dung lượng file upload tối đa (MB)"
                                                name="maxFileSizeMB"
                                                rules={[{ required: true, message: 'Vui lòng nhập giới hạn dung lượng file!' }]}
                                            >
                                                <Input type="number" min={1} placeholder="Ví dụ: 25, 50, 100..." size="large" addonAfter="MB" />
                                            </Form.Item>

                                            <Form.Item style={{ marginTop: 25 }}>
                                                <Button type="primary" htmlType="submit" icon={<SettingOutlined />} size="large">
                                                    Lưu Cấu Hình Hệ Thống
                                                </Button>
                                            </Form.Item>
                                        </Form>
                                    </div>
                                </div>
                            )}

                        </Content>
                    </Layout>
                </Layout>
            </Layout>
        );
    }
    //#endregion
    // ==================== UI 3: GIAO DIỆN VENDOR (NHÀ THẦU) ====================
    //#region UI Client
    if (user.role === 'Vendor') {
        const vendorColumns = [
            { title: 'Mã gói', dataIndex: 'tenderID', key: 'tenderID', render: (text, record) => text || record.tenderId || record.TenderId },
            { title: 'Tên gói thầu', dataIndex: 'title', key: 'title', width: '25%' },
            { title: 'Mô tả yêu cầu', dataIndex: 'description', key: 'description' },
            { title: 'Giá trần (Ngân sách)', dataIndex: 'budget', key: 'budget', render: (val) => <span style={{ fontWeight: '500' }}>{val?.toLocaleString()} VNĐ</span> },
            { title: 'Hạn nộp thầu', dataIndex: 'deadline', key: 'deadline', render: (date) => date ? new Date(date).toLocaleDateString() : 'Chưa có' },
            {
                title: 'Hành động',
                key: 'action',
                render: (_, record) => (
                    <Button
                        type="primary"
                        danger
                        icon={<FileTextOutlined />}
                        onClick={() => {
                            setSelectedTender(record);
                            setIsBidModalOpen(true);
                        }}
                    >
                        Nộp Hồ Sơ Thầu
                    </Button>
                ),
            },
        ];

        return (
            <Layout style={{ minHeight: '100vh', with: '100%' }}>
                {/* 🚀 ĐOẠN STYLE GHI ĐÈ CSS CỦA ANT DESIGN ĐỂ HIỆN FILESIZE KHÔNG BỊ KHUẤT */}
                <style>{`   
                     /* Cấu hình lại khung chứa item file */
                     .custom-upload-container .ant-upload-list-item-info {display: flex !important; align-items: center !important; width: 100% !important}
    
                    /* ÉP BUỘC tên file chỉ được chiếm tối đa 65% chiều ngang dòng */
                    .custom-upload-container .ant-upload-list-item-name {max-width: 65% !important; display: inline-block !important; overflow: hidden !important;text-overflow: ellipsis !important; white-space: nowrap !important }

                    /*Đảm bảo phần dung lượng file (extra) luôn nổi lên bên phải và không bị co ép */
                    .custom-upload-container .ant-upload-list-item-extra {display: inline-block !important;flex-shrink: 0 !important; margin-left: auto !important}
                   
                    /* Đè trực tiếp lên ID root bất chấp nó nằm ở file CSS nào */
                    #root {
                    width: 100% !important;
                    max-width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    display: flex !important;
                    flex-direction: column !important;
                    min-height: 100vh !important;
                `} </style>

                <Header style={{ display: 'flex', alignItems: 'center', background: '#002140', padding: '0 20px' }}>
                    <div style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>CỔNG THÔNG TIN NHÀ THẦU</div>
                    <div style={{ marginLeft: 'auto', color: 'white' }}>
                        <UserOutlined /> Nhà thầu: {user.fullName} | <Button type="link" danger onClick={() => setUser(null)}>Đăng xuất</Button>
                    </div>
                </Header>

                <Content style={{ padding: '30px' }}>
                    <h2 style={{ marginBottom: 20, color: 'black' }}>Gói Thầu Mở Rộng Đang Chờ Nộp Hồ Sơ</h2>

                    <Table
                        dataSource={tenders}
                        columns={vendorColumns}
                        rowKey={(record) => record.tenderID || record.tenderId || record.TenderId}
                        loading={loading}
                    />

                    {/* ---- MODAL FORM NHẬP THÔNG TIN ĐẤU THẦU CỦA VENDOR ---- */}
                    <Modal
                        title={selectedTender ? `NỘP HỒ SƠ ĐẤU THẦU: ${selectedTender.title}` : 'NỘP HỒ SƠ THẦU'}
                        open={isBidModalOpen}
                        onCancel={() => {
                            setIsBidModalOpen(false);
                            bidForm.resetFields();
                            setFileList([]);
                        }}
                        footer={null}
                    >
                        <Form form={bidForm} layout="vertical" onFinish={onSubmitedBid}>
                            <Form.Item
                                label="Giá chào thầu của bạn (VNĐ)"
                                name="bidAmount"
                                rules={[{ required: true, message: "Vui lòng nhập giá chào thầu!" }]}
                            >
                                <Input type="number" placeholder="Nhập số tiền dự thầu..." />
                            </Form.Item>

                            {/* Bao bọc ô Upload bằng class custom-upload-container để CSS hoạt động */}
                            <div className="custom-upload-container">
                                <Form.Item
                                    label="Hồ sơ năng lực / Tài liệu kỹ thuật đính kèm (PDF, Word)"
                                    name="proposalFile"
                                    valuePropName="fileList"
                                    getValueFromEvent={(e) => Array.isArray(e) ? e : e?.fileList}
                                >
                                    <Dragger
                                        multiple={false}
                                        fileList={fileList}
                                        // Sử dụng itemRender chuẩn để vừa giữ logic của Ant Design vừa tùy biến layout tên file
                                        itemRender={(originNode, file, fileList, actions) => {
                                            // Lấy icon thùng rác chính gốc từ node mặc định của Ant Design
                                            const deleteIcon = originNode.props?.children?.find(
                                                child => child?.props?.className?.includes('ant-upload-list-item-action')
                                            ) || (
                                                    // Phương án dự phòng nếu cấu trúc dom thay đổi
                                                    <Button
                                                        type="text"
                                                        danger
                                                        size="small"
                                                        onClick={actions.remove}
                                                        style={{ fontSize: 14 }}
                                                    >
                                                        🗑️
                                                    </Button>
                                                );

                                            return (
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: '8px 12px',
                                                    background: '#f5f5f5',
                                                    borderRadius: 4,
                                                    marginTop: 8
                                                }}>
                                                    {/* Khối bên trái: Tên file dài tự co gọn + Dung lượng màu cam bám đuôi */}
                                                    <div style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        minWidth: 0,
                                                        flex: 1
                                                    }}>
                                                        {/* Đã bỏ icon kẹp giấy phía trước theo yêu cầu */}
                                                        <span style={{
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap',
                                                            fontWeight: '500',
                                                            color: '#262626'
                                                        }}>
                                                            {file.name}
                                                        </span>

                                                        <span style={{
                                                            color: '#fa8c16',
                                                            fontSize: 12,
                                                            fontWeight: '500',
                                                            marginLeft: 8,
                                                            whiteSpace: 'nowrap',
                                                            flexShrink: 0
                                                        }}>
                                                            ({formatFileSize(file.size)})
                                                        </span>
                                                    </div>

                                                    {/* Khối bên phải: Trả lại đúng cụm icon thùng rác cũ, click xóa file cực mượt */}
                                                    <div style={{ marginLeft: 12, flexShrink: 0 }} onClick={actions.remove}>
                                                        {deleteIcon}
                                                    </div>
                                                </div>
                                            );
                                        }}
                                        onChange={(info) => {
                                            let newFileList = [...info.fileList].slice(-1);
                                            newFileList = newFileList.filter(file => file.status !== 'error');
                                            setFileList(newFileList);
                                        }}
                                        beforeUpload={(file) => {
                                            const allowedTypes = ['.pdf', '.doc', '.docx'];
                                            const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
                                            const isAllowed = allowedTypes.includes(fileExtension);

                                            if (!isAllowed) {
                                                message.error(`Hệ thống không tiếp nhận file đuôi ${fileExtension}! Vui lòng chỉ chọn PDF hoặc Word.`);
                                                return Upload.LIST_IGNORE;
                                            }

                                            const isOverLimit = file.size / 1024 / 1024 < maxFileSize;
                                            if (!isOverLimit) {
                                                message.error(`Dung lượng tệp vượt quá giới hạn cấu hình hệ thống (Tối đa ${maxFileSize}MB)!`);
                                                return Upload.LIST_IGNORE;
                                            }

                                            file.status = 'done';
                                            setFileList([file]);
                                            return false;
                                        }}
                                        onRemove={() => {
                                            setFileList([]);
                                        }}
                                    >
                                        <p className="ant-upload-drag-icon">
                                            <InboxOutlined style={{ color: '#1890ff' }} />
                                        </p>
                                        <p className="ant-upload-text">Kéo thả file vào đây hoặc nhấp chuột để chọn file</p>
                                        <p className="ant-upload-hint">
                                            Hệ thống chỉ chấp nhận định dạng .pdf, .doc, .docx. Giới hạn tải lên tối đa {maxFileSize}MB.
                                        </p>
                                    </Dragger>
                                </Form.Item>
                            </div>

                            <Form.Item label="Ghi chú kỹ thuật kèm theo" name="note">
                                <Input.TextArea rows={3} placeholder="Ghi chú thêm về biện pháp thi công, tiến độ..." />
                            </Form.Item>

                            <Button
                                type="primary"
                                htmlType="submit"
                                block
                                size="large"
                                loading={loading}
                                style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                            >
                                Xác Nhận Gửi Hồ Sơ Dự Thầu
                            </Button>
                        </Form>
                    </Modal>
                </Content>
            </Layout>
        );
    }
    return null;
    //#endregion
}
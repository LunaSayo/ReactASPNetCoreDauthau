import {
    DownloadOutlined, FileTextOutlined, HistoryOutlined, PlusOutlined, UserOutlined,
    SettingOutlined, KeyOutlined, SearchOutlined, FileExcelOutlined, FilePdfOutlined, TeamOutlined
} from '@ant-design/icons';
import { Button, Form, Input, Layout, Modal, Space, Table, message, Menu, Tag, Select } from 'antd';
import axios from 'axios';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import PackageList from '../components/PackageList'

const { Option } = Select;
const { Header, Content } = Layout;

function PackageListWrapper({ tenderId, currentUser }) {
    const [packages, setPackages] = useState([]);
    const [loading, setLoading] = useState(false);

    // ⭐ Load lần đầu — dùng ignore flag, setState nằm trong async callback
    useEffect(() => {
        let ignore = false;

        const load = async () => {
            // setLoading(true) cũng nên bọc trong async — OK vì đây là async callback
            setLoading(true);
            try {
                const res = await axios.get(
                    `https://localhost:7010/api/TenderPackages/tender/${tenderId}`
                );
                if (!ignore) {
                    setPackages(res.data || []);
                }
            } catch (error) {
                console.error('Lỗi tải gói con:', error);
                if (!ignore) {
                    message.error('Không thể tải danh sách gói con!');
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        };

        load();

        return () => {
            ignore = true;
        };
    }, [tenderId]);

    // ⭐ Hàm reload thủ công — chỉ gọi từ sự kiện người dùng, không từ effect
    const handleReload = async () => {
        try {
            const res = await axios.get(
                `https://localhost:7010/api/TenderPackages/tender/${tenderId}`
            );
            setPackages(res.data || []);
        } catch (error) {
            console.error('Lỗi reload:', error);
            message.error('Không thể tải lại danh sách gói con!');
        }
    };

    return (
        <div style={{ padding: '12px 20px', background: '#fafafa', borderRadius: 6 }}>
            <PackageList
                tenderId={tenderId}
                packages={packages}
                currentUser={currentUser}
                onReload={handleReload}
            />
        </div>
    );
}
// Trang quản trị (Admin / Manager) - yêu cầu đăng nhập.
// Nhà thầu (Vendor) không dùng trang này: họ tra cứu & nộp hồ sơ ở các trang công khai (BiddingSearchPage / BiddingDetailPage).

export default function Dashboard() {
    const navigate = useNavigate();
    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem('user');
        const loginTime = localStorage.getItem('loginTime');

        if (savedUser && loginTime) {
            const now = new Date().getTime();
            const fiveMinutes = 5 * 60 * 1000; // 5 phút tính bằng milliseconds

            if (now - parseInt(loginTime, 10) > fiveMinutes) {
                localStorage.removeItem('user');
                localStorage.removeItem('token');
                localStorage.removeItem('loginTime');
                return null;
            }
            return JSON.parse(savedUser);
        }
        return null;
    });
    const handleLogout = useCallback(() => {
        setUser(null);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        localStorage.removeItem('loginTime');
        message.info("Đã đăng xuất");
    }, []);
    useEffect(() => {
        if (!user) return;

        const checkTimeout = () => {
            const loginTime = localStorage.getItem('loginTime');
            if (!loginTime) return;

            const now = new Date().getTime();
            const fiveMinutes = 5 * 60 * 1000; // 5 phút

            if (now - parseInt(loginTime, 10) >= fiveMinutes) {
                handleLogout();
                message.warning("Phiên đăng nhập đã hết hạn (5 phút). Vui lòng đăng nhập lại!");
            }
        };
        const interval = setInterval(checkTimeout, 10000);
        return () => clearInterval(interval);
    }, [user, handleLogout]);
    const [tenders, setTenders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
    const [changePasswordForm] = Form.useForm();
    const [isTenderModalOpen, setIsTenderModalOpen] = useState(false);
    const [isBidModalOpen, setIsBidModalOpen] = useState(false);
    const [selectedTender, setSelectedTender] = useState(null);
    const [internalUsers, setInternalUsers] = useState([]);
    const [internalSearchText, setInternalSearchText] = useState('');
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [userForm] = Form.useForm();
    const [vendors, setVendors] = useState([]);
    const [searchText, setSearchText] = useState('');
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [latestBidsData, setLatestBidsData] = useState([]);
    const [bidHistoryData, setBidHistoryData] = useState([]);
    const [selectedVendorName, setSelectedVendorName] = useState("");
    const [currentPath, setCurrentPath] = useState("");
    const [maxFileSize, setMaxFileSize] = useState(25);
    const [tenderForm] = Form.useForm();
    const [configForm] = Form.useForm();
    const [adminMenuKey, setAdminMenuKey] = useState('packages');
    //====================[ LẤY DANH SÁCH GÓI THẦU ]====================// 
    const fetchTenders = useCallback(async () => {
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
    }, []);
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
    }, [fetchTenders]);
    const fetchInternalUsers = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get('https://localhost:7010/api/Users/internal-users');
            setInternalUsers(res.data);
        } catch {
            message.error("Lỗi khi tải danh sách tài khoản nội bộ!");
        } finally {
            setLoading(false);
        }
    }, []);
    const handleOpenUserModal = (record = null) => {
        setEditingUser(record);
        setIsUserModalOpen(true);
        if (record) {
            userForm.setFieldsValue({
                userName: record.userName,
                fullName: record.fullName,
                role: record.role || 'MANAGER',
                password: '', // Để trống khi sửa
            });
        } else {
            userForm.resetFields();
        }
    };

    const onSaveInternalUser = async (values) => {
        setLoading(true);
        try {
            const requesterId = user?.userId || user?.userID || user?.id;

            if (!requesterId) {
                message.error("Không xác định được tài khoản đang đăng nhập!");
                setLoading(false);
                return;
            }

            if (editingUser) {
                const userId = editingUser.userId;
                if (!userId) {
                    message.error("Không tìm thấy ID tài khoản để cập nhật!");
                    setLoading(false);
                    return;
                }

                const payload = {
                    requesterId: Number(requesterId),  // ← THÊM
                    fullName: values.fullName,
                    role: values.role,
                };
                if (values.password?.trim()) {
                    payload.passwordHash = values.password;
                }

                await axios.put(
                    `https://localhost:7010/api/Users/internal-users/${userId}`,
                    payload
                );
                message.success("Cập nhật tài khoản nội bộ thành công!");
            } else {
                const payload = {
                    requesterId: Number(requesterId),  // ← THÊM
                    userName: values.userName,
                    fullName: values.fullName,
                    role: values.role,
                    passwordHash: values.password,
                };

                await axios.post(
                    'https://localhost:7010/api/Users/internal-users',
                    payload
                );
                message.success("Tạo mới tài khoản nội bộ thành công!");
            }
            setIsUserModalOpen(false);
            userForm.resetFields();
            fetchInternalUsers();
        } catch (error) {
            console.error("Lỗi lưu tài khoản nội bộ:", error);
            message.error(
                error.response?.data?.message
                || `Lỗi ${error.response?.status}: Không thể lưu tài khoản!`
            );
        } finally {
            setLoading(false);
        }
    };


    const fetchVendors = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axios.get("https://localhost:7010/api/Users/vendors");
            setVendors(response.data);
        } catch (error) {
            console.error("Lỗi lấy danh sách nhà thầu:", error);
            message.error("Không thể tải danh sách nhà thầu!");
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        if (adminMenuKey === 'vendors') {
            setTimeout(() => fetchVendors(), 0);
        } else if (adminMenuKey === 'internal-users') {
            setTimeout(() => fetchInternalUsers(), 0);
        }
    }, [adminMenuKey]);
    const filteredInternalUsers = internalUsers.filter(u =>
        (u.fullName && u.fullName.toLowerCase().includes(internalSearchText.toLowerCase())) ||
        (u.userName && u.userName.toLowerCase().includes(internalSearchText.toLowerCase()))

    );
    //====================[ LẤY THÔNG TIN CẤU HÌNH HỆ THỐNG ]====================// 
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
    //====================[ LƯU CẤU HÌNH HỆ THỐNG ]====================// 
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
    //====================[ XỬ LÝ ĐỔI MẬT KHẨU ]====================//
    const onChangePassword = async (values) => {
        const userId = user?.id || user?.userID || user?.userId;
        try {
            await axios.post('https://localhost:7010/api/Users/change-password', {
                userId: Number(userId),
                oldPassword: values.oldPassword,
                newPassword: values.newPassword
            });
            message.success("Đổi mật khẩu thành công! Vui lòng sử dụng mật khẩu mới cho lần đăng nhập sau.");
            setIsChangePasswordOpen(false);
            changePasswordForm.resetFields();
        } catch (error) {
            console.error(error);
            const errMsg = error.response?.data?.message || "Lỗi khi đổi mật khẩu!";
            message.error(errMsg);
        }
    };
    //====================[ ADMIN: XỬ LÝ TẠO GÓI THẦU MỚI ]====================//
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
    //====================[ ADMIN: XỬ LÝ MỞ XEM DANH SÁCH VENDOR NỘP THẦU ]====================//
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
    //====================[ ADMIN: XỬ LÝ XEM LỊCH SỬ THAY ĐỔI TRONG GÓI THẦU ]====================//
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
            message.error("Không thể tải lịch sử sửa đổi của nhà thầu nà y!");
        }
    };
    const filteredVendors = vendors.filter((vendor) => {
        const search = searchText.toLowerCase();
        const companyName = (vendor.companyName || '').toLowerCase();
        const taxCode = (vendor.taxCode || '').toLowerCase();
        const fullName = (vendor.fullName || vendor.userName || '').toLowerCase();

        return companyName.includes(search) || taxCode.includes(search) || fullName.includes(search);
    });
    const exportToExcel = () => {
        if (filteredVendors.length === 0) {
            message.warning("Không có dữ liệu để xuất file!");
            return;
        }

        const dataToExport = filteredVendors.map((v, index) => ({
            "STT": index + 1,
            "Tên Công Ty": v.companyName || 'Chưa cập nhật',
            "Mã Số Thuế": v.taxCode || 'N/A',
            "Tài Khoản": v.userName,
            "Mật Khẩu Hash": v.passwordHash,
            "Vai Trò": v.role || 'Vendor',
            "Người Đại Diện": v.fullName || v.userName,
            "Số Điện Thoại": v.phone || 'N/A',
            "Email": v.email || 'N/A',
            "Địa Chỉ": v.address || 'N/A',
            "Ngày Đăng Ký": v.createdAt ? new Date(v.createdAt).toLocaleDateString('vi-VN') : 'N/A',
            "Lần Đăng Nhập Gần Nhất": v.lastLoginAt ? new Date(v.lastLoginAt).toLocaleString('vi-VN') : 'Chưa đăng nhập'
        }));

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "DanhSachNhaThau");
        XLSX.writeFile(workbook, `Danh_Sach_Nha_Thau_${new Date().toISOString().slice(0, 10)}.xlsx`);
        message.success("Xuất file Excel thành công!");
    };
    const exportToPDF = () => {
        if (filteredVendors.length === 0) {
            message.warning("Không có dữ liệu để xuất file!");
            return;
        }

        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text("DANH SACH NHA THAU DANG KY HE THONG", 14, 15);

        const tableColumn = ["STT", "Ten Cong Ty", "MST", "Nguoi Dai Dien", "So Dien Thoai", "Email"];
        const tableRows = filteredVendors.map((v, index) => [
            index + 1,
            v.companyName || '',
            v.taxCode || '',
            v.fullName || v.userName || '',
            v.phone || '',
            v.email || ''
        ]);

        doc.autoTable({
            head: [tableColumn],
            body: tableRows,
            startY: 25,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [24, 144, 255] }
        });

        doc.save(`Danh_Sach_Nha_Thau_${new Date().toISOString().slice(0, 10)}.pdf`);
        message.success("Xuất file PDF thành công!");
    };

    //====================[ BẢO VỆ ROUTE: BẮT BUỘC ĐĂNG NHẬP VÀ ĐÚNG QUYỀN ADMIN/MANAGER ]====================//
    useEffect(() => {
        if (!user) {
            navigate('/login', { replace: true });
        }
    }, [user, navigate]);

    if (!user) return null;

    //====================[ UI2: GIAO DIỆN ADMIN (BÊN MỜI THẦU) ]====================//
    const userRole = (user.role || '').toUpperCase();
    const isAdminOrManager = userRole === 'ADMIN' || userRole === 'MANAGER';
    const isSelf = editingUser && (
        (editingUser.userId || editingUser.userID) === (user?.userId || user?.userID || user?.id)
    );

    if (isAdminOrManager) {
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
                        <UserOutlined /> Xin chào, {user.fullName || user.userName} | <Button type="link" danger onClick={handleLogout}>Đăng xuất</Button>
                    </Space>
                </Header>
                <Layout>
                    <Layout.Sider width={260} theme="light" style={{ borderRight: '1px solid #f0f0f0' }}>
                        <Menu
                            mode="inline"
                            selectedKeys={[adminMenuKey]}
                            defaultOpenKeys={['settings-group']}
                            onClick={(e) => {
                                if (e.key === 'change-password') {
                                    setIsChangePasswordOpen(true);
                                } else if (e.key === 'settings') {
                                    setAdminMenuKey('settings');
                                    handleOpenConfigModal();
                                } else {
                                    setAdminMenuKey(e.key);
                                }
                            }}
                            style={{ height: '100%', paddingTop: 10 }}
                            items={[
                                {
                                    key: 'packages',
                                    icon: <FileTextOutlined />,
                                    label: 'Quản lý gói thầu / hồ sơ'
                                },
                                {
                                    key: 'vendors',
                                    icon: <TeamOutlined />,
                                    label: 'Quản lý nhà thầu'
                                },

                                {
                                    key: 'internal-users',
                                    icon: <UserOutlined />,
                                    label: 'Quản lý tài khoản nội bộ'
                                },
                                {
                                    key: 'settings-group',
                                    icon: <SettingOutlined />,
                                    label: 'Cấu hình & Thiết lập',
                                    children: [
                                        {
                                            key: 'settings',
                                            icon: <SettingOutlined />,
                                            label: 'Cấu hình hệ thống'
                                        },
                                        {
                                            key: 'change-password',
                                            icon: <KeyOutlined />,
                                            label: 'Đổi mật khẩu'
                                        }
                                    ]
                                }
                            ]}
                        />
                    </Layout.Sider>
                    <Layout style={{ padding: '30px' }}>
                        <Content style={{ background: '#fff', padding: 24, margin: 0, minHeight: 280, borderRadius: 8 }}>
                            {/* TAB QUẢN LÝ DANH SÁCH GÓI THẦU */}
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
                                        expandable={{
                                            expandedRowRender: (record) => {
                                                const tenderId = record.tenderID ?? record.tenderId ?? record.TenderId ?? record.id;
                                                return (
                                                    <PackageListWrapper
                                                        tenderId={tenderId}
                                                        currentUser={user}
                                                    />
                                                );
                                            },
                                        }}
                                    />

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
                                                { title: 'Tên nhà thầu', dataIndex: 'companyName', render: (text, rec) => <span style={{ fontWeight: '500', color: '#1890ff' }}>{text || `Nhà thầu số ${rec.vendorId || rec.vendorID}`}</span> },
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

                            {/* TAB QUẢN LÝ DANH SÁCH NHÀ THẦU */}
                            {adminMenuKey === 'vendors' && (
                                <div>
                                    <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h2 style={{ color: 'black', margin: 0 }}>Danh Sách Nhà Thầu Đăng Ký</h2>
                                        <Space>
                                            <Button
                                                type="primary"
                                                style={{ backgroundColor: '#389e0d', borderColor: '#389e0d' }}
                                                icon={<FileExcelOutlined />}
                                                onClick={exportToExcel}
                                            >
                                                Xuất Excel
                                            </Button>
                                            <Button
                                                type="primary"
                                                danger
                                                icon={<FilePdfOutlined />}
                                                onClick={exportToPDF}
                                            >
                                                Xuất PDF
                                            </Button>
                                        </Space>
                                    </div>

                                    <div style={{ marginBottom: 16 }}>
                                        <Input
                                            placeholder="Nhập tên công ty, mã số thuế hoặc tên người đại diện để tìm kiếm..."
                                            prefix={<SearchOutlined />}
                                            value={searchText}
                                            onChange={(e) => setSearchText(e.target.value)}
                                            allowClear
                                            size="large"
                                            style={{ width: 450 }}
                                        />
                                    </div>

                                    <Table
                                        dataSource={filteredVendors}
                                        rowKey={(record) => record.id || record.vendorID || record.userID}
                                        loading={loading}
                                        columns={[
                                            { title: 'STT', key: 'stt', width: 60, render: (_, __, index) => index + 1 },
                                            { title: 'Tên Công Ty / Nhà Thầu', dataIndex: 'companyName', key: 'companyName', render: (text) => <strong style={{ color: '#1890ff' }}>{text || 'Chưa cập nhật'}</strong> },
                                            { title: 'Mã Số Thuế', dataIndex: 'taxCode', key: 'taxCode', render: (text) => <span style={{ fontWeight: '500' }}>{text || 'N/A'}</span> },
                                            { title: 'Tài Khoản', dataIndex: 'userName', key: 'userName', render: (text) => <Tag color="blue">{text}</Tag> },
                                            {
                                                title: 'Mật Khẩu', dataIndex: 'passwordHash', key: 'passwordHash', width: 180,
                                                render: (text) => (
                                                    <Input.Password
                                                        value={text || ''}
                                                        readOnly
                                                        bordered={false}
                                                        style={{ padding: 0 }}
                                                    />
                                                )
                                            },
                                            { title: 'Vai Trò', dataIndex: 'role', key: 'role', render: (role) => <Tag color="purple">{role || 'Vendor'}</Tag> },
                                            { title: 'Người Đại Diện', dataIndex: 'fullName', key: 'fullName', render: (text, record) => text || record.userName },
                                            { title: 'Số Điện Thoại', dataIndex: 'phone', key: 'phone', render: (text) => text || 'N/A' },
                                            { title: 'Email Liên Hệ', dataIndex: 'email', key: 'email', render: (text) => text || 'N/A' },
                                            { title: 'Địa Chỉ', dataIndex: 'address', key: 'address', render: (text) => text || 'N/A' },
                                            { title: 'Ngày Đăng Ký', dataIndex: 'createdAt', key: 'createdAt', render: (date) => date ? new Date(date).toLocaleDateString('vi-VN') : 'Chưa rõ' },
                                            {
                                                title: 'Lần Đăng Nhập Gần Nhất', dataIndex: 'lastLoginAt', key: 'lastLoginAt', render: (date) => date ? (
                                                    <Tag color="green">{new Date(date).toLocaleString('vi-VN')}</Tag>
                                                ) : (
                                                    <Tag color="default">Chưa từng đăng nhập</Tag>
                                                )
                                            }
                                        ]}
                                        pagination={{ pageSize: 8 }}
                                        scroll={{ x: 1300 }}
                                    />
                                </div>
                            )}

                            {/* TAB QUẢN LÝ TÀI KHOẢN NỘI BỘ */}
                            {adminMenuKey === 'internal-users' && (
                                <div>
                                    <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h2 style={{ color: 'black', margin: 0 }}>Danh Sách Tài Khoản Nội Bộ</h2>
                                        <Button type="primary" icon={<PlusOutlined />} size="large" onClick={() => handleOpenUserModal(null)}>
                                            Tạo Tài Khoản Mới
                                        </Button>
                                    </div>

                                    <div style={{ marginBottom: 16 }}>
                                        <Input
                                            placeholder="Tìm theo tên, tài khoản hoặc email..."
                                            prefix={<SearchOutlined />}
                                            value={internalSearchText}
                                            onChange={(e) => setInternalSearchText(e.target.value)}
                                            allowClear
                                            size="large"
                                            style={{ width: 400 }}
                                        />
                                    </div>

                                    <Table
                                        dataSource={filteredInternalUsers}
                                        rowKey={(record) => record.id || record.userID || record.userId}
                                        loading={loading}
                                        columns={[
                                            { title: 'STT', key: 'stt', width: 60, render: (_, __, index) => index + 1 },
                                            { title: 'Họ và tên', dataIndex: 'fullName', key: 'fullName' },
                                            { title: 'Mã đăng nhập', dataIndex: 'userName', key: 'userName', render: (text) => <Tag color="blue">{text}</Tag> },
                                            {
                                                title: 'Vai trò',
                                                dataIndex: 'role',
                                                key: 'role',
                                                render: (role) => <Tag color={role === 'ADMIN' || role === 'Admin' ? 'gold' : 'cyan'}>{role}</Tag>
                                            },
                                            {
                                                title: 'Hành động',
                                                key: 'action',
                                                render: (_, record) => (
                                                    <Button type="link" onClick={() => handleOpenUserModal(record)}>
                                                        Chỉnh sửa / Đổi MK
                                                    </Button>
                                                ),
                                            }
                                        ]}
                                    />
                                </div>
                            )}

                            {/* TAB QUẢN LÝ CẤU HÌNH HỆ THỐNG */}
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
                                            <Form.Item label="Thay đổi đường dẫn thư mục lưu file mới" name="path" rules={[{ required: true, message: 'Vui lòng điền đường dẫn thư mục!' }]}>
                                                <Input placeholder="Ví dụ: D:\DuAnDauThau\Uploads" size="large" />
                                            </Form.Item>
                                            <Form.Item label="Giới hạn dung lượng file upload tối đa (MB)" name="maxFileSizeMB" rules={[{ required: true, message: 'Vui lòng nhập giới hạn dung lượng file!' }]}>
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

                {/* MODAL ĐỔI MẬT KHẨU */}
                <Modal
                    title={<span><KeyOutlined /> THAY ĐỔI MẬT KHẨU TÀI KHOẢN</span>}
                    open={isChangePasswordOpen}
                    onCancel={() => {
                        setIsChangePasswordOpen(false);
                        changePasswordForm.resetFields();
                    }}
                    footer={null}
                    width={450}
                >
                    <Form form={changePasswordForm} layout="vertical" onFinish={onChangePassword}>
                        <Form.Item
                            label="Mật khẩu hiện tại"
                            name="oldPassword"
                            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
                        >
                            <Input.Password placeholder="Nhập mật khẩu đang sử dụng..." />
                        </Form.Item>

                        <Form.Item
                            label="Mật khẩu mới"
                            name="newPassword"
                            rules={[
                                { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
                                { min: 6, message: 'Mật khẩu tối thiểu phải từ 6 ký tự!' }
                            ]}
                        >
                            <Input.Password placeholder="Nhập mật khẩu mới..." />
                        </Form.Item>

                        <Form.Item
                            label="Xác nhận mật khẩu mới"
                            name="confirmPassword"
                            dependencies={['newPassword']}
                            rules={[
                                { required: true, message: 'Vui lòng xác nhận mật khẩu mới!' },
                                ({ getFieldValue }) => ({
                                    validator(_, value) {
                                        if (!value || getFieldValue('newPassword') === value) {
                                            return Promise.resolve();
                                        }
                                        return Promise.reject(new Error('Mật khẩu xác nhận không trùng khớp!'));
                                    },
                                }),
                            ]}
                        >
                            <Input.Password placeholder="Nhập lại mật khẩu mới..." />
                        </Form.Item>

                        <Form.Item style={{ textAlign: 'right', marginBottom: 0, marginTop: 20 }}>
                            <Space>
                                <Button onClick={() => {
                                    setIsChangePasswordOpen(false);
                                    changePasswordForm.resetFields();
                                }}>
                                    Hủy bỏ
                                </Button>
                                <Button type="primary" htmlType="submit">
                                    Cập Nhật Mật Khẩu
                                </Button>
                            </Space>
                        </Form.Item>
                    </Form>
                </Modal>

                {/* MODAL THÊM / SỬA TÀI KHOẢN NỘI BỘ */}
                <Modal
                    title={editingUser ? "CHỈNH SỬA TÀI KHOẢN NỘI BỘ" : "TẠO TÀI KHOẢN NỘI BỘ MỚI"}
                    open={isUserModalOpen}
                    onCancel={() => {
                        setIsUserModalOpen(false);
                        userForm.resetFields();
                    }}
                    footer={null}
                >
                    <Form form={userForm} layout="vertical" onFinish={onSaveInternalUser}>
                        <Form.Item label="Họ và tên" name="fullName" rules={[{ required: true, message: 'Vui lòng nhập họ tên!' }]}>
                            <Input placeholder="Ví dụ: Nguyễn Văn A" />
                        </Form.Item>
                        <Form.Item label="Tên đăng nhập" name="userName" rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập!' }]}>
                            <Input placeholder="Nhập tên đăng nhập..." disabled={!!editingUser} />
                        </Form.Item>
                        <Form.Item
                            label={editingUser ? "Mật khẩu mới (Bỏ trống nếu không đổi)" : "Mật khẩu"}
                            name="password"
                            rules={[{ required: !editingUser, message: 'Vui lòng nhập mật khẩu!' }]}
                        >
                            <Input.Password placeholder="Nhập mật khẩu..." />
                        </Form.Item>

                        <Form.Item
                            label="Vai trò"
                            name="role"
                            rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
                        >
                            <Select
                                placeholder="Chọn vai trò"
                                disabled={isSelf}  // ← không cho tự đổi role
                            >
                                {(user?.role || '').toUpperCase() === 'ADMIN' && (
                                    <Option value="ADMIN">ADMIN (Quản trị hệ thống)</Option>
                                )}
                                <Option value="MANAGER">MANAGER (Quản lý gói thầu)</Option>
                            </Select>
                        </Form.Item>

                        <Form.Item style={{ textAlign: 'right', marginBottom: 0, marginTop: 20 }}>
                            <Space>
                                <Button onClick={() => setIsUserModalOpen(false)}>Hủy bỏ</Button>
                                <Button type="primary" htmlType="submit" loading={loading}>
                                    Lưu Thông Tin
                                </Button>
                            </Space>
                        </Form.Item>
                    </Form>
                </Modal>
            </Layout>
        );
    }

    // Tài khoản không phải Admin/Manager (ví dụ Vendor lỡ vào /dashboard) -> đưa về trang tra cứu công khai
    navigate('/goi-thau', { replace: true });
    return null;
}

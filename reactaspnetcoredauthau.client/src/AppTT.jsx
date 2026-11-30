import { DownloadOutlined, FileTextOutlined, HistoryOutlined, InboxOutlined, LoginOutlined, PlusOutlined, UserAddOutlined, UserOutlined, SettingOutlined, KeyOutlined, ClockCircleOutlined, SearchOutlined, FileExcelOutlined, FilePdfOutlined, TeamOutlined } from '@ant-design/icons';
import { Button, Card, Col, Form, Input, Layout, Modal, Row, Space, Table, Upload, message, Menu, Tag, Select } from 'antd';
import axios from 'axios';
import { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import GuestLayout from './layouts/GuestLayout';            // Layout chung cho trang công khai (Header có nút Đăng nhập / Đăng ký)
import HomePage from './pages/HomePage';
import BiddingSearchPage from './pages/BiddingSearchPage';
import BiddingDetailPage from './pages/BiddingDetailPage';  
import LoginPage from './pages/LoginPage';

const { Option } = Select;
const { Header, Content } = Layout;
const { Dragger } = Upload;
//====================[ XỬ LÝ ĐƯỜNG DẪN TRANG WEB ]====================//
function App() {
    return (
        <BrowserRouter>
            <Routes>
                {/* KHÔNG CẦN ĐĂNG NHẬP: Người dùng truy cập bình thường */}
                <Route element={<GuestLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/goi-thau" element={<BiddingSearchPage />} />
                    <Route path="/goi-thau/:id" element={<BiddingDetailPage />} />
                </Route>

                {/* Trang đăng nhập / đăng ký */}
                <Route path="/login" element={<LoginPage />} />

                {/* CÁC ROUTE CẦN ĐĂNG NHẬP (Quản trị / Nộp hồ sơ) */}
                {/* <Route path="/user/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} /> */}
            </Routes>
        </BrowserRouter>
    );
}

//====================[ XỬ LÝ ĐẾM NGƯỜI THỜI GIAN MỞ THẦU CÒN LẠI ]====================//
//#region
const CountdownCell = ({ deadline }) => {
    const formatTimeLeft = (diff) => {
        if (diff <= 0) return { text: 'Đã hết hạn', expired: true };

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((diff / 1000 / 60) % 60);
        const seconds = Math.floor((diff / 1000) % 60);

        if (days > 0) return { text: `Còn ${days} ngày ${hours} giờ`, expired: false };
        if (hours > 0) return { text: `Còn ${hours} giờ ${minutes} phút`, expired: false };
        return { text: `Còn ${minutes} phút ${seconds} giây`, expired: false };
    };

    const [status, setStatus] = useState(() => {
        if (!deadline) return { text: 'Không có hạn', expired: false };
        const diff = new Date(deadline).getTime() - new Date().getTime();
        return formatTimeLeft(diff);
    });

    useEffect(() => {
        if (!deadline) return;

        const timer = setInterval(() => {
            const diff = new Date(deadline).getTime() - new Date().getTime();
            const newStatus = formatTimeLeft(diff);
            setStatus(newStatus);

            if (diff <= 0) {
                clearInterval(timer);
            }
        }, 1000);                                   

        return () => clearInterval(timer);
    }, [deadline]);

    if (!deadline) return <span style={{ color: '#8c8c8c' }}>Không giới hạn</span>;

    if (status.expired) {
        return <Tag color="red" icon={<ClockCircleOutlined />}>Đã hết hạn nộp</Tag>;
    }

    return (
        <Tag color="orange" icon={<ClockCircleOutlined />}>
            {status.text}
        </Tag>
    );
};
//#endregion


export default function App() {
    // Tự động đính kèm Token vào mọi Request Axios
    axios.interceptors.request.use((config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    }, (error) => {
        return Promise.reject(error);
    });

    //===============[ ĐĂNG NHẬP | ĐĂNG KÝ | ĐỔI MK ]==============//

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

    // Kiểm tra role trước khi hiển thị tab hoặc render Route
    const currentRole = user?.role; // 'Admin' | 'ADMIN' | 'MANAGER'
    const [tenders, setTenders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isRegisterMode, setIsRegisterMode] = useState(false);
    const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
    const [changePasswordForm] = Form.useForm();

    //===============[ NỘP HỒ SƠ THẦU ]==============//
    const [isTenderModalOpen, setIsTenderModalOpen] = useState(false);
    const [isBidModalOpen, setIsBidModalOpen] = useState(false);
    const [selectedTender, setSelectedTender] = useState(null);
    const [fileList, setFileList] = useState([]);

    //===============[ QUẢN LÝ TÀI KHOẢN NỘI BỘ ]==============//
    const [internalUsers, setInternalUsers] = useState([]);
    const [internalSearchText, setInternalSearchText] = useState('');
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [userForm] = Form.useForm();

    //===============[ QUẢN LÝ DANH SÁCH NHÀ THẦU ]==============//
    const [vendors, setVendors] = useState([]);
    const [searchText, setSearchText] = useState('');

    //===============[ XEM LỊCH SỬ ĐẤU THẦU ]==============//
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [latestBidsData, setLatestBidsData] = useState([]);
    const [bidHistoryData, setBidHistoryData] = useState([]);
    const [selectedVendorName, setSelectedVendorName] = useState("");

    //===============[ ADMIN SETTING ]==============//
    const [currentPath, setCurrentPath] = useState("");
    const [maxFileSize, setMaxFileSize] = useState(25);


    //===============[ GUI ]==============//
    const [tenderForm] = Form.useForm();
    const [bidForm] = Form.useForm();
    const [registerForm] = Form.useForm();
    const [configForm] = Form.useForm();

    //===============[ SIDE BAR ]==============//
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

    // Hàm tải danh sách gói thầu dành cho Vendor
    const fetchVendorTenders = useCallback(async () => {
        await fetchTenders();
    }, [fetchTenders]);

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

    //====================[ ADMIN: QUẢN LÝ DANH SÁCH TÀI KHOẢN NỘI BỘ ]====================//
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

    //====================[ ADMIN: QUẢN LÝ DANH SÁCH TÀI KHOẢN NỘI BỘ ]====================//
    const handleOpenUserModal = (record = null) => {
        setEditingUser(record);
        setIsUserModalOpen(true);
        if (record) {
            userForm.setFieldsValue({
                userName: record.userName,
                fullName: record.fullName,
                email: record.email,
                role: record.role || 'MANAGER',
                password: '', // Để trống khi sửa
            });
        } else {
            userForm.resetFields();
        }
    };

    // Lưu thông tin (Thêm mới hoặc Cập nhật)
    const onSaveInternalUser = async (values) => {
        setLoading(true);
        try {
            if (editingUser) {
                // Cập nhật
                const payload = { ...values };
                if (!payload.password) delete payload.password; // Không đổi pass thì xóa field

                await axios.put(`https://localhost:7010/api/Users/internal-users/${editingUser.id || editingUser.userID}`, payload);
                message.success("Cập nhật tài khoản nội bộ thành công!");
            } else {
                // Tạo mới
                await axios.post('https://localhost:7010/api/Users/internal-users', values);
                message.success("Tạo mới tài khoản nội bộ thành công!");
            }
            setIsUserModalOpen(false);
            userForm.resetFields();
            fetchInternalUsers();
        } catch (error) {
            console.error(error);
            message.error(error.response?.data?.message || "Lỗi khi lưu thông tin tài khoản!");
        } finally {
            setLoading(false);
        }
    };

    //====================[ ADMIN: QUẢN LÝ DANH SÁCH TÀI KHOẢN NHÀ THẦU ]====================//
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

    // Effect chuyển đổi Tab trong Admin
    useEffect(() => {
        if (adminMenuKey === 'vendors') {
            setTimeout(() => fetchVendors(), 0);
        } else if (adminMenuKey === 'internal-users') {
            setTimeout(() => fetchInternalUsers(), 0);
        }
    }, [adminMenuKey]);

    const filteredInternalUsers = internalUsers.filter(u =>
        (u.fullName && u.fullName.toLowerCase().includes(internalSearchText.toLowerCase())) ||
        (u.userName && u.userName.toLowerCase().includes(internalSearchText.toLowerCase())) ||
        (u.email && u.email.toLowerCase().includes(internalSearchText.toLowerCase()))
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

            setUser(userData);
            message.success(`Chào mừng ${userData.fullName || userData.userName} đã quay trở lại!`);

            if (userData.role === 'Admin') {
                fetchTenders();
            } else {
                fetchVendorTenders();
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
            message.success(res.data.message || "Đăng ký thành công!");
            setIsRegisterMode(false);
            registerForm.resetFields();
        } catch (error) {
            console.error(error);
            message.error(error.response?.data?.message || "Đăng ký thất bại!");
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
            message.error("Không thể tải lịch sử sửa đổi của nhà thầu này!");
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

    //====================[ VENDOR: XỬ LÝ NỘP HỒ SƠ THẦU ]====================//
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

    const formatFileSize = (bytes) => {
        if (!bytes) return '0.00 MB';
        const megabytes = bytes / (1024 * 1024);
        return `${megabytes.toFixed(2)} MB`;
    };

    //====================[ UI1: ĐĂNG NHẬP | ĐĂNG KÝ ]====================//
    if (!user) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', width: '100%', backgroundColor: '#f0f2f5' }}>
                <style>{`                           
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

    //====================[ UI2: GIAO DIỆN ADMIN (BÊN MỜI THẦU) ]====================//
    const userRole = (user.role || '').toUpperCase();
    const isAdminOrManager = userRole === 'ADMIN' || userRole === 'MANAGER';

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
                                            {                                                                                 22222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222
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
                                        rowKey={(record) => record.id || record.userID}
                                        loading={loading}
                                        columns={[
                                            { title: 'STT', key: 'stt', width: 60, render: (_, __, index) => index + 1 },
                                            { title: 'Họ và tên', dataIndex: 'fullName', key: 'fullName' },
                                            { title: 'Mã đăng nhập', dataIndex: 'userName', key: 'userName', render: (text) => <Tag color="blue">{text}</Tag> },
                                            { title: 'Email', dataIndex: 'email', key: 'email' },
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
                        <Form.Item label="Email" name="email" rules={[{ required: true, type: 'email', message: 'Vui lòng nhập email hợp lệ!' }]}>
                            <Input placeholder="example@domain.com" />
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
                            initialValue="MANAGER"
                            rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
                        >
                            <Select placeholder="Chọn vai trò">
                                <Option value="ADMIN">ADMIN (Quản trị hệ thống)</Option>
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

    //====================[ UI3: GIAO DIỆN VENDOR (NHÀ THẦU) ]====================
    if (user.role === 'Vendor') {
        const vendorColumns = [
            { title: 'Mã gói', dataIndex: 'tenderID', key: 'tenderID', render: (text, record) => text || record.tenderId || record.TenderId },
            { title: 'Tên gói thầu', dataIndex: 'title', key: 'title', width: '25%' },
            { title: 'Mô tả yêu cầu', dataIndex: 'description', key: 'description' },
            { title: 'Giá trần (Ngân sách)', dataIndex: 'budget', key: 'budget', render: (val) => <span style={{ fontWeight: '500' }}>{val?.toLocaleString()} VNĐ</span> },
            { title: 'Hạn nộp thầu', dataIndex: 'deadline', key: 'deadline', render: (date) => date ? new Date(date).toLocaleDateString() : 'Chưa có' },
            { title: 'Thời gian còn lại', key: 'countdown', render: (_, record) => <CountdownCell deadline={record.deadline} /> },
            {
                title: 'Hành động',
                key: 'action',
                render: (_, record) => {
                    const isExpired = record.deadline ? new Date(record.deadline).getTime() < new Date().getTime() : false;
                    return (
                        <Button
                            type="primary"
                            danger={!isExpired}
                            disabled={isExpired}
                            icon={<FileTextOutlined />}
                            onClick={() => {
                                setSelectedTender(record);
                                setIsBidModalOpen(true);
                            }}
                        >
                            {isExpired ? 'Đã Đóng Thầu' : 'Nộp Hồ Sơ Thầu'}
                        </Button>
                    );
                },
            },
        ];

        return (
            <Layout style={{ minHeight: '100vh', width: '100%' }}>
                <style>{`   
                     .custom-upload-container .ant-upload-list-item-info {display: flex !important; align-items: center !important; width: 100% !important}
                    .custom-upload-container .ant-upload-list-item-name {max-width: 65% !important; display: inline-block !important; overflow: hidden !important;text-overflow: ellipsis !important; white-space: nowrap !important }
                    .custom-upload-container .ant-upload-list-item-extra {display: inline-block !important;flex-shrink: 0 !important; margin-left: auto !important}   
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
                        <UserOutlined /> Nhà thầu: {user.fullName || user.userName} | <Button type="link" danger onClick={handleLogout}>Đăng xuất</Button>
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
                </Content>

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
                                    itemRender={(originNode, file, fileList, actions) => {
                                        const deleteIcon = originNode.props?.children?.find(
                                            child => child?.props?.className?.includes('ant-upload-list-item-action')
                                        ) || (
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
                                                padding: '8px 12ptatic factstoy qua',
                                                background: '#f5f5f5',
                                                borderRadius: 4,
                                                marginTop: 8
                                            }}>
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    minWidth: 0,
                                                    flex: 1
                                                }}>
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
            </Layout>
        );
    }

    return null;
}
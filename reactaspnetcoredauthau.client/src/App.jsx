import axios from 'axios';
import { BrowserRouter, Route, Routes } from 'react-router-dom';

import GuestLayout from './layouts/GuestLayout';            // Layout chung cho trang công khai (Header có nút Đăng nhập / Đăng ký)
import HomePage from './pages/HomePage';
import BiddingSearchPage from './pages/BiddingSearchPage';
import BiddingDetailPage from './pages/BiddingDetailPage';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';

// Đính kèm token vào mọi request Axios — đăng ký 1 lần duy nhất ở ngoài component
// (tránh lỗi đăng ký lại interceptor mỗi lần re-render).
axios.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => Promise.reject(error));

//====================[ XỬ LÝ ĐƯỜNG DẪN TRANG WEB ]====================//
export default function App() {
    return (
        <BrowserRouter>
            <Routes>
                {/* KHÔNG CẦN ĐĂNG NHẬP: Người dùng truy cập bình thường, có thể xem/tra cứu gói thầu tự do */}
                <Route element={<GuestLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/goi-thau" element={<BiddingSearchPage />} />
                    <Route path="/goi-thau/:id" element={<BiddingDetailPage />} />
                </Route>

                {/* Trang đăng nhập / đăng ký — chỉ được điều hướng tới khi cần (vd. bấm Nộp hồ sơ) */}
                <Route path="/login" element={<LoginPage />} />

                {/* CẦN ĐĂNG NHẬP (Admin / Manager): tự kiểm tra quyền và điều hướng về /login bên trong Dashboard */}
                <Route path="/dashboard" element={<Dashboard />} />
            </Routes>
        </BrowserRouter>
    );
}

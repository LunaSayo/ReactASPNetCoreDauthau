import { FileTextOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Input, Table, Tag } from 'antd';
import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CountdownCell from '../components/CountdownCell';

// Trang tra cứu gói thầu — công khai, ai cũng xem được, không cần đăng nhập.
// Bấm "Xem chi tiết" sẽ sang trang chi tiết; việc kiểm tra đăng nhập chỉ xảy ra khi bấm "Nộp hồ sơ" ở trang chi tiết.
export default function BiddingSearchPage() {
    const navigate = useNavigate();
    const [tenders, setTenders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState('');

    const fetchTenders = async () => {
        setLoading(true);
        try {
            const response = await axios.get("https://localhost:7010/api/Tenders/latest");
            setTenders(response.data || []);
        } catch (error) {
            console.error("Lỗi khi tải danh sách gói thầu:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTenders();
    }, []);

    const filteredTenders = useMemo(() => {
        const search = searchText.toLowerCase().trim();
        if (!search) return tenders;
        return tenders.filter(t => (t.title || '').toLowerCase().includes(search));
    }, [tenders, searchText]);

    const columns = [
        { title: 'Mã gói', dataIndex: 'tenderID', key: 'tenderID', render: (text, record) => text || record.tenderId || record.TenderId },
        { title: 'Tên gói thầu', dataIndex: 'title', key: 'title', width: '28%' },
        { title: 'Ngân sách (VNĐ)', dataIndex: 'budget', key: 'budget', render: (val) => val?.toLocaleString() },
        { title: 'Hạn nộp thầu', dataIndex: 'deadline', key: 'deadline', render: (date) => date ? new Date(date).toLocaleDateString() : 'Chưa có' },
        { title: 'Thời gian còn lại', key: 'countdown', render: (_, record) => <CountdownCell deadline={record.deadline} /> },
        {
            title: 'Trạng thái',
            dataIndex: 'status',
            key: 'status',
            render: (status) => status === 1
                ? <Tag color="green">Đang mở thầu</Tag>
                : <Tag color="red">Đã đóng / Tạm ẩn</Tag>
        },
        {
            title: 'Hành động',
            key: 'action',
            render: (_, record) => {
                const id = record.tenderID ?? record.tenderId ?? record.TenderId ?? record.id;
                return (
                    <Button type="primary" ghost size="small" icon={<FileTextOutlined />} onClick={() => navigate(`/goi-thau/${id}`)}>
                        Xem chi tiết
                    </Button>
                );
            },
        },
    ];

    return (
        <div style={{ padding: '30px 48px' }}>
            <h2 style={{ marginBottom: 20 }}>Tra Cứu Gói Thầu</h2>

            <Input
                placeholder="Nhập tên gói thầu để tìm kiếm..."
                prefix={<SearchOutlined />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                allowClear
                size="large"
                style={{ width: 420, marginBottom: 20 }}
            />

            <Table
                dataSource={filteredTenders}
                columns={columns}
                rowKey={(record) => record.tenderID || record.tenderId || record.TenderId}
                loading={loading}
            />
        </div>
    );
}

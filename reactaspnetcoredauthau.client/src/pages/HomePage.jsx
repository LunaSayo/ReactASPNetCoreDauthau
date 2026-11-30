import { FileSearchOutlined, SafetyCertificateOutlined, TeamOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Button, Card, Col, Row, Skeleton, Tag } from 'antd';
import axios from 'axios';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CountdownCell from '../components/CountdownCell';

// Trang chủ / giới thiệu công khai — không cần đăng nhập.
export default function HomePage() {
    const navigate = useNavigate();
    const [tenders, setTenders] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchLatest = async () => {
            setLoading(true);
            try {
                const res = await axios.get("https://localhost:7010/api/Tenders/latest");
                setTenders(res.data || []);
            } catch (error) {
                console.error("Lỗi khi tải danh sách gói thầu:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchLatest();
    }, []);

    const openCount = tenders.filter(t => t.status === 1).length;
    const featured = tenders.slice(0, 5);

    return (
        <div>
            {/* HERO BANNER */}
            <div style={{
                background: 'linear-gradient(135deg, #001529 0%, #0958d9 100%)',
                color: 'white',
                padding: '72px 24px',
                textAlign: 'center'
            }}>
                <h1 style={{ color: 'white', fontSize: 36, marginBottom: 16 }}>
                    Cổng Thông Tin Đấu Thầu Điện Tử
                </h1>
                <p style={{ fontSize: 16, maxWidth: 680, margin: '0 auto 32px', color: 'rgba(255,255,255,0.85)' }}>
                    Tra cứu công khai, minh bạch các gói thầu đang mời thầu. Nhà thầu có thể xem thông tin
                    chi tiết miễn phí và nộp hồ sơ dự thầu trực tuyến sau khi đăng ký tài khoản.
                </p>
                <Button
                    type="primary"
                    size="large"
                    icon={<FileSearchOutlined />}
                    onClick={() => navigate('/goi-thau')}
                    style={{ height: 48, paddingInline: 32, fontSize: 16 }}
                >
                    Tra Cứu Gói Thầu Ngay
                </Button>
            </div>

            {/* SỐ LIỆU NHANH */}
            <Row gutter={24} style={{ padding: '32px 48px 0' }} justify="center">
                <Col xs={24} sm={8}>
                    <Card variant="borderless" style={{ textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                        <ThunderboltOutlined style={{ fontSize: 28, color: '#faad14' }} />
                        <div style={{ fontSize: 28, fontWeight: 'bold', marginTop: 8 }}>{loading ? '—' : openCount}</div>
                        <div style={{ color: '#8c8c8c' }}>Gói thầu đang mở</div>
                    </Card>
                </Col>
                <Col xs={24} sm={8}>
                    <Card variant="borderless" style={{ textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                        <SafetyCertificateOutlined style={{ fontSize: 28, color: '#52c41a' }} />
                        <div style={{ fontSize: 28, fontWeight: 'bold', marginTop: 8 }}>100%</div>
                        <div style={{ color: '#8c8c8c' }}>Thông tin công khai, minh bạch</div>
                    </Card>
                </Col>
                <Col xs={24} sm={8}>
                    <Card variant="borderless" style={{ textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                        <TeamOutlined style={{ fontSize: 28, color: '#1890ff' }} />
                        <div style={{ fontSize: 28, fontWeight: 'bold', marginTop: 8 }}>Trực tuyến</div>
                        <div style={{ color: '#8c8c8c' }}>Đăng ký & nộp hồ sơ dự thầu</div>
                    </Card>
                </Col>
            </Row>

            {/* GÓI THẦU MỚI NHẤT */}
            <div style={{ padding: '48px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <h2 style={{ margin: 0 }}>Gói Thầu Mới Đăng Tải</h2>
                    <Button type="link" onClick={() => navigate('/goi-thau')}>Xem tất cả &rarr;</Button>
                </div>

                {loading ? (
                    <Skeleton active paragraph={{ rows: 4 }} />
                ) : featured.length === 0 ? (
                    <div style={{ color: '#8c8c8c' }}>Hiện chưa có gói thầu nào được đăng tải.</div>
                ) : (
                    <Row gutter={[16, 16]}>
                        {featured.map((t) => {
                            const id = t.tenderID ?? t.tenderId ?? t.TenderId ?? t.id;
                            return (
                                <Col xs={24} md={12} key={id}>
                                    <Card
                                        hoverable
                                        onClick={() => navigate(`/goi-thau/${id}`)}
                                        title={t.title}
                                        extra={t.status === 1
                                            ? <Tag color="green">Đang mở thầu</Tag>
                                            : <Tag color="red">Đã đóng</Tag>}
                                    >
                                        <p style={{ color: '#595959', minHeight: 44 }}>
                                            {t.description ? `${t.description.slice(0, 100)}${t.description.length > 100 ? '…' : ''}` : 'Chưa có mô tả.'}
                                        </p>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <strong>{t.budget?.toLocaleString()} VNĐ</strong>
                                            <CountdownCell deadline={t.deadline} />
                                        </div>
                                    </Card>
                                </Col>
                            );
                        })}
                    </Row>
                )}
            </div>
        </div>
    );
}

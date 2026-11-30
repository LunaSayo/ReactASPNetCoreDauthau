import { ClockCircleOutlined, FileTextOutlined, InboxOutlined } from '@ant-design/icons';
import { Button, Card, Descriptions, Form, Input, Modal, Skeleton, Tag, Upload, message } from 'antd';
import axios from 'axios';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import CountdownCell from '../components/CountdownCell';

const { Dragger } = Upload;

// Trang chi tiết 1 gói thầu — công khai, ai cũng xem được.
// Chỉ khi bấm nút "Nộp hồ sơ thầu" mới kiểm tra đăng nhập: chưa đăng nhập -> chuyển sang /login
// (kèm redirect quay lại đúng trang này); đã đăng nhập là Vendor -> mở form nộp hồ sơ ngay.
export default function BiddingDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [tender, setTender] = useState(null);
    const [loading, setLoading] = useState(true);
    const [maxFileSize, setMaxFileSize] = useState(25);

    const [isBidModalOpen, setIsBidModalOpen] = useState(false);
    const [fileList, setFileList] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [bidForm] = Form.useForm();

    useEffect(() => {
        const fetchDetail = async () => {
            setLoading(true);
            try {
                // Giả định backend có sẵn endpoint lấy chi tiết theo Id. Nếu API thực tế đặt tên khác,
                // chỉ cần đổi đường dẫn bên dưới.
                const res = await axios.get(`https://localhost:7010/api/Tenders/${id}`);
                setTender(res.data);
            } catch (error) {
                console.error("Không lấy được gói thầu theo Id, thử lấy từ danh sách mới nhất:", error);
                try {
                    const listRes = await axios.get("https://localhost:7010/api/Tenders/latest");
                    const found = (listRes.data || []).find(t =>
                        String(t.tenderID ?? t.tenderId ?? t.TenderId ?? t.id) === String(id)
                    );
                    setTender(found || null);
                } catch (innerError) {
                    console.error(innerError);
                    message.error("Không thể tải thông tin gói thầu!");
                }
            } finally {
                setLoading(false);
            }
        };

        const fetchFileSizeLimit = async () => {
            try {
                const res = await axios.get("https://localhost:7010/api/Settings/file-size-limit");
                setMaxFileSize(res.data.maxFileSizeMB);
            } catch (error) {
                console.error("Không lấy được dung lượng file mặc định", error);
            }
        };

        fetchDetail();
        fetchFileSizeLimit();
    }, [id]);

    //====================[ KIỂM TRA ĐĂNG NHẬP KHI BẤM NỘP HỒ SƠ ]====================//
    const handleClickSubmitBid = () => {
        const savedUser = localStorage.getItem('user');
        const loginTime = localStorage.getItem('loginTime');

        let currentUser = null;
        if (savedUser && loginTime) {
            const now = new Date().getTime();
            const fiveMinutes = 5 * 60 * 1000;
            if (now - parseInt(loginTime, 10) <= fiveMinutes) {
                currentUser = JSON.parse(savedUser);
            }
        }

        if (!currentUser) {
            message.info("Vui lòng đăng nhập tài khoản nhà thầu để nộp hồ sơ!");
            navigate(`/login?redirect=/goi-thau/${id}`);
            return;
        }

        if ((currentUser.role || '').toUpperCase() !== 'VENDOR' && currentUser.role !== 'Vendor') {
            message.warning("Chỉ tài khoản nhà thầu (Vendor) mới được nộp hồ sơ dự thầu!");
            return;
        }

        setIsBidModalOpen(true);
    };

    //====================[ NỘP HỒ SƠ THẦU ]====================//
    const onSubmitedBid = async (values) => {
        const savedUser = JSON.parse(localStorage.getItem('user') || 'null');
        const tId = tender?.tenderID ?? tender?.tenderId ?? tender?.TenderId ?? tender?.id;
        const vId = savedUser?.vendorId ?? savedUser?.vendorID ?? savedUser?.VendorId ?? savedUser?.id;

        if (!tId || !vId) {
            message.error("Lỗi xác thực định danh: Mã gói thầu hoặc Nhà thầu trống!");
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

        setSubmitting(true);
        try {
            const token = localStorage.getItem('token');
            const response = await axios.post('https://localhost:7010/api/Bids', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                }
            });

            message.success(response.data?.message || "Nộp hồ sơ thầu thành công!");
            setIsBidModalOpen(false);
            bidForm.resetFields();
            setFileList([]);
        } catch (error) {
            console.error(error);
            const errMsg = error.response?.data?.message || "Lỗi dữ liệu đầu vào hoặc vượt quá ngân sách trần (400 Bad Request)!";
            message.error(errMsg);
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return <div style={{ padding: '30px 48px' }}><Skeleton active paragraph={{ rows: 8 }} /></div>;
    }

    if (!tender) {
        return (
            <div style={{ padding: '30px 48px' }}>
                <h2>Không tìm thấy gói thầu</h2>
                <Link to="/goi-thau">&larr; Quay lại danh sách tra cứu</Link>
            </div>
        );
    }

    const isExpired = tender.deadline ? new Date(tender.deadline).getTime() < new Date().getTime() : false;

    return (
        <div style={{ padding: '30px 48px' }}>
            <div style={{ marginBottom: 16 }}>
                <Link to="/goi-thau">&larr; Quay lại danh sách tra cứu</Link>
            </div>

            <Card
                title={<span style={{ fontSize: 18 }}>{tender.title}</span>}
                extra={tender.status === 1
                    ? <Tag color="green">Đang mở thầu</Tag>
                    : <Tag color="red">Đã đóng / Tạm ẩn</Tag>}
            >
                <Descriptions bordered column={1} size="middle">
                    <Descriptions.Item label="Mã gói thầu">
                        {tender.tenderID ?? tender.tenderId ?? tender.TenderId ?? tender.id}
                    </Descriptions.Item>
                    <Descriptions.Item label="Mô tả / Yêu cầu kỹ thuật">
                        {tender.description || 'Chưa có mô tả.'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Ngân sách (giá trần)">
                        <strong>{tender.budget?.toLocaleString()} VNĐ</strong>
                    </Descriptions.Item>
                    <Descriptions.Item label="Ngày đăng">
                        {tender.postedDate ? new Date(tender.postedDate).toLocaleDateString() : 'Chưa rõ'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Hạn nộp hồ sơ">
                        {tender.deadline ? new Date(tender.deadline).toLocaleDateString() : 'Không giới hạn'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Thời gian còn lại">
                        <CountdownCell deadline={tender.deadline} />
                    </Descriptions.Item>
                </Descriptions>

                <div style={{ marginTop: 24, textAlign: 'right' }}>
                    <Button
                        type="primary"
                        danger={!isExpired}
                        disabled={isExpired}
                        size="large"
                        icon={isExpired ? <ClockCircleOutlined /> : <FileTextOutlined />}
                        onClick={handleClickSubmitBid}
                    >
                        {isExpired ? 'Đã Đóng Thầu' : 'Nộp Hồ Sơ Thầu'}
                    </Button>
                </div>
            </Card>

            <Modal
                title={`NỘP HỒ SƠ ĐẤU THẦU: ${tender.title}`}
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

                    <Form.Item
                        label="Hồ sơ năng lực / Tài liệu kỹ thuật đính kèm (PDF, Word)"
                        name="proposalFile"
                        valuePropName="fileList"
                        getValueFromEvent={(e) => Array.isArray(e) ? e : e?.fileList}
                    >
                        <Dragger
                            multiple={false}
                            fileList={fileList}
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
                            onRemove={() => setFileList([])}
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

                    <Form.Item label="Ghi chú kỹ thuật kèm theo" name="note">
                        <Input.TextArea rows={3} placeholder="Ghi chú thêm về biện pháp thi công, tiến độ..." />
                    </Form.Item>

                    <Button
                        type="primary"
                        htmlType="submit"
                        block
                        size="large"
                        loading={submitting}
                        style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                    >
                        Xác Nhận Gửi Hồ Sơ Dự Thầu
                    </Button>
                </Form>
            </Modal>
        </div>
    );
}

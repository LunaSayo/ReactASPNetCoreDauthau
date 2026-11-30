import { DownloadOutlined, HistoryOutlined } from '@ant-design/icons';
import { Button, Descriptions, Modal, Space, Table, Tag, message } from 'antd';
import axios from 'axios';
import { useEffect, useState } from 'react';
import PackageStatusTag from './PackageStatusTag';

/**
 * Modal chi tiết gói thầu con:
 * - Thông tin gói
 * - Danh sách hồ sơ dự thầu
 * - Cho phép APPROVER chọn hồ sơ trúng thầu
 */
export default function PackageDetailModal({
    open,
    onCancel,
    packageId,
    currentUser,
    onApproveClick,
}) {
    const [packageData, setPackageData] = useState(null);
    const [bids, setBids] = useState([]);
    const [loading, setLoading] = useState(false);
    const [historyModalOpen, setHistoryModalOpen] = useState(false);
    const [historyData, setHistoryData] = useState([]);
    const fetchPackageDetail = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`https://localhost:7010/api/TenderPackages/${packageId}`);
            setPackageData(res.data);
        } catch (error) {
            message.error('Không thể tải thông tin gói con!');
        } finally {
            setLoading(false);
        }
    };

    const fetchBids = async () => {
        try {
            const res = await axios.get(`https://localhost:7010/api/Bids/package/${packageId}`);
            setBids(res.data || []);
        } catch (error) {
            console.error('Lỗi lấy hồ sơ dự thầu:', error);
            setBids([]);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await axios.get(`https://localhost:7010/api/TenderAuditLogs/package/${packageId}`);
            setHistoryData(res.data || []);
            setHistoryModalOpen(true);
        } catch (error) {
            message.error('Không thể tải lịch sử!');
        }
    };

    useEffect(() => {
        if (open && packageId) {
            fetchPackageDetail();
            fetchBids();
        }
    }, [open, packageId]);

    const fetchPackageDetail = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`https://localhost:7010/api/TenderPackages/${packageId}`);
            setPackageData(res.data);
        } catch (error) {
            message.error('Không thể tải thông tin gói con!');
        } finally {
            setLoading(false);
        }
    };

    const fetchBids = async () => {
        try {
            const res = await axios.get(`https://localhost:7010/api/Bids/package/${packageId}`);
            setBids(res.data || []);
        } catch (error) {
            console.error('Lỗi lấy hồ sơ dự thầu:', error);
            setBids([]);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await axios.get(`https://localhost:7010/api/TenderAuditLogs/package/${packageId}`);
            setHistoryData(res.data || []);
            setHistoryModalOpen(true);
        } catch (error) {
            message.error('Không thể tải lịch sử!');
        }
    };

    const role = (currentUser?.role || '').toUpperCase();
    const isApprover = role === 'ADMIN' || role === 'APPROVER';
    const canApprove = packageData?.status === 4 && isApprover;

    return (
        <>
            <Modal
                title={`CHI TIẾT GÓI THẦU CON: ${packageData?.packageName || ''}`}
                open={open}
                onCancel={onCancel}
                width={1000}
                footer={[
                    <Button key="history" icon={<HistoryOutlined />} onClick={fetchHistory}>
                        Xem lịch sử
                    </Button>,
                    canApprove && (
                        <Button
                            key="approve"
                            type="primary"
                            onClick={() => {
                                onApproveClick?.(packageData);
                            }}
                        >
                            Phê duyệt kết quả
                        </Button>
                    ),
                    <Button key="close" onClick={onCancel}>
                        Đóng
                    </Button>,
                ].filter(Boolean)}
            >
                {packageData && (
                    <>
                        <Descriptions bordered column={2} size="small" style={{ marginBottom: 20 }}>
                            <Descriptions.Item label="Mã gói" span={1}>
                                {packageData.packageCode || '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label="Trạng thái" span={1}>
                                <PackageStatusTag status={packageData.status} />
                            </Descriptions.Item>
                            <Descriptions.Item label="Ngân sách" span={2}>
                                <strong style={{ color: '#cf1322' }}>
                                    {packageData.budget?.toLocaleString()} VNĐ
                                </strong>
                            </Descriptions.Item>
                            <Descriptions.Item label="Hạn nộp hồ sơ" span={1}>
                                {packageData.bidClosingDate
                                    ? new Date(packageData.bidClosingDate).toLocaleString('vi-VN')
                                    : '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label="Ngày mở thầu" span={1}>
                                {packageData.bidOpeningDate
                                    ? new Date(packageData.bidOpeningDate).toLocaleString('vi-VN')
                                    : '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label="Mô tả" span={2}>
                                {packageData.description || '—'}
                            </Descriptions.Item>

                            {packageData.winningVendorName && (
                                <>
                                    <Descriptions.Item label="Nhà thầu trúng" span={1}>
                                        <Tag color="gold">{packageData.winningVendorName}</Tag>
                                    </Descriptions.Item>
                                    <Descriptions.Item label="Giá trúng thầu" span={1}>
                                        <strong style={{ color: '#52c41a' }}>
                                            {packageData.winningAmount?.toLocaleString()} VNĐ
                                        </strong>
                                    </Descriptions.Item>
                                </>
                            )}

                            {packageData.approvedByName && (
                                <Descriptions.Item label="Người phê duyệt" span={2}>
                                    {packageData.approvedByName} —{' '}
                                    {packageData.approvedAt
                                        ? new Date(packageData.approvedAt).toLocaleString('vi-VN')
                                        : ''}
                                </Descriptions.Item>
                            )}
                        </Descriptions>
                    </>
                )}

                <h3 style={{ marginTop: 20 }}>Danh sách hồ sơ dự thầu ({bids.length})</h3>
                <Table
                    dataSource={bids}
                    rowKey={(r) => r.bidID || r.bidId}
                    loading={loading}
                    size="small"
                    pagination={{ pageSize: 5 }}
                    columns={[
                        {
                            title: 'Mã hồ sơ',
                            dataIndex: 'bidId',
                            key: 'bidId',
                            render: (text, rec) => text || rec.bidID,
                            width: 90,
                        },
                        {
                            title: 'Nhà thầu',
                            dataIndex: 'companyName',
                            key: 'companyName',
                            render: (text, rec) => (
                                <span style={{ fontWeight: 500, color: '#1890ff' }}>
                                    {text || `Nhà thầu #${rec.vendorId || rec.vendorID}`}
                                </span>
                            ),
                        },
                        {
                            title: 'Giá chào (VNĐ)',
                            dataIndex: 'bidAmount',
                            key: 'bidAmount',
                            render: (val) => (
                                <strong style={{ color: '#cf1322' }}>
                                    {val?.toLocaleString()}
                                </strong>
                            ),
                        },
                        {
                            title: 'Ngày nộp',
                            dataIndex: 'submissionDate',
                            key: 'submissionDate',
                            render: (date) =>
                                date ? new Date(date).toLocaleString('vi-VN') : '—',
                        },
                        {
                            title: 'Kết quả',
                            dataIndex: 'isSelected',
                            key: 'isSelected',
                            render: (isSelected) =>
                                isSelected ? (
                                    <Tag color="gold">🏆 Trúng thầu</Tag>
                                ) : (
                                    <Tag color="default">Chưa chọn</Tag>
                                ),
                        },
                        {
                            title: 'File',
                            dataIndex: 'proposalFileUrl',
                            key: 'proposalFileUrl',
                            render: (url) =>
                                url ? (
                                    <Button
                                        type="link"
                                        size="small"
                                        icon={<DownloadOutlined />}
                                        href={`https://localhost:7010${url}`}
                                        target="_blank"
                                    >
                                        Tải
                                    </Button>
                                ) : (
                                    <span style={{ color: '#bfbfbf' }}>—</span>
                                ),
                        },
                    ]}
                />
            </Modal>

            {/* Modal lịch sử */}
            <Modal
                title="LỊCH SỬ THAO TÁC GÓI THẦU CON"
                open={historyModalOpen}
                onCancel={() => setHistoryModalOpen(false)}
                footer={<Button onClick={() => setHistoryModalOpen(false)}>Đóng</Button>}
                width={750}
            >
                <Table
                    dataSource={historyData}
                    rowKey="logID"
                    size="small"
                    pagination={{ pageSize: 8 }}
                    columns={[
                        {
                            title: 'Thời gian',
                            dataIndex: 'performedAt',
                            key: 'performedAt',
                            render: (date) =>
                                date ? new Date(date).toLocaleString('vi-VN') : '—',
                            width: 150,
                        },
                        {
                            title: 'Người thực hiện',
                            dataIndex: 'performerName',
                            key: 'performerName',
                            width: 130,
                        },
                        {
                            title: 'Hành động',
                            dataIndex: 'action',
                            key: 'action',
                            render: (action) => <Tag color="blue">{action}</Tag>,
                            width: 130,
                        },
                        {
                            title: 'Mô tả',
                            dataIndex: 'description',
                            key: 'description',
                        },
                    ]}
                />
            </Modal>
        </>
    );
}
import {
    PlusOutlined,
    EyeOutlined,
    EditOutlined,
    SendOutlined,
    UnlockOutlined,
    LockOutlined,
    CloseCircleOutlined,
    CheckCircleOutlined,
    FileDoneOutlined,
} from '@ant-design/icons';
import { Button, Popconfirm, Space, Table, Tag, message, Tooltip } from 'antd';
import axios from 'axios';
import { useState } from 'react';
import PackageStatusTag from './PackageStatusTag';
import PackageFormModal from './PackageFormModal';
import PackageDetailModal from './PackageDetailModal';
import ApprovePackageModal from './ApprovePackageModal';

/**
 * Danh sách gói thầu con của 1 gói chính.
 * Cho phép: tạo, sửa, công bố, mở, đóng, hủy, duyệt, xem chi tiết.
 */
export default function PackageList({ tenderId, packages, currentUser, onReload }) {
    const [formModalOpen, setFormModalOpen] = useState(false);
    const [editingPackage, setEditingPackage] = useState(null);

    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [viewingPackageId, setViewingPackageId] = useState(null);

    const [approveModalOpen, setApproveModalOpen] = useState(false);
    const [approvingPackage, setApprovingPackage] = useState(null);

    const userRole = (currentUser?.role || '').toUpperCase();
    const isAdminOrApprover = userRole === 'ADMIN' || userRole === 'APPROVER';
    const isManager = userRole === 'MANAGER';
    const canCreate = isAdminOrApprover || isManager;

    // ==================== HÀNH ĐỘNG ====================
    const callAction = async (packageId, action, extraBody = {}) => {
        try {
            await axios.post(
                `https://localhost:7010/api/TenderPackages/${packageId}/${action}`,
                {
                    requesterId: currentUser?.userId,
                    ...extraBody,
                }
            );
            message.success(`Thao tác thành công!`);
            onReload?.();
        } catch (error) {
            console.error(error);
            message.error(
                error.response?.data?.message ||
                `Lỗi ${error.response?.status}: Không thể thực hiện thao tác!`
            );
        }
    };

    const callReview = async (packageId) => {
        try {
            await axios.post(
                `https://localhost:7010/api/TenderApprovals/${packageId}/review`,
                { requesterId: currentUser?.userId }
            );
            message.success('Bắt đầu đánh giá!');
            onReload?.();
        } catch (error) {
            message.error(error.response?.data?.message || 'Lỗi khi bắt đầu đánh giá!');
        }
    };

    const callContract = async (packageId) => {
        try {
            await axios.post(
                `https://localhost:7010/api/TenderApprovals/${packageId}/contract`,
                { requesterId: currentUser?.userId }
            );
            message.success('Đã xác nhận ký hợp đồng!');
            onReload?.();
        } catch (error) {
            message.error(error.response?.data?.message || 'Lỗi!');
        }
    };

    const callComplete = async (packageId) => {
        try {
            await axios.post(
                `https://localhost:7010/api/TenderApprovals/${packageId}/complete`,
                { requesterId: currentUser?.userId }
            );
            message.success('Đã hoàn thành gói thầu!');
            onReload?.();
        } catch (error) {
            message.error(error.response?.data?.message || 'Lỗi!');
        }
    };

    // ==================== RENDER NÚT HÀNH ĐỘNG ====================
    const renderActions = (record) => {
        const status = record.status;
        const buttons = [];

        // Xem chi tiết — luôn có
        buttons.push(
            <Button
                key="view"
                type="link"
                size="small"
                icon={<EyeOutlined />}
                onClick={() => {
                    setViewingPackageId(record.packageID);
                    setDetailModalOpen(true);
                }}
            >
                Chi tiết
            </Button>
        );

        // Sửa — chỉ DRAFT
        if (status === 0) {
            buttons.push(
                <Button
                    key="edit"
                    type="link"
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => {
                        setEditingPackage(record);
                        setFormModalOpen(true);
                    }}
                >
                    Sửa
                </Button>
            );
        }

        // Công bố — DRAFT → PUBLISHED
        if (status === 0) {
            buttons.push(
                <Popconfirm
                    key="publish"
                    title="Công bố gói con này?"
                    description="Sau khi công bố, sẽ không sửa được nữa."
                    onConfirm={() => callAction(record.packageID, 'publish')}
                    okText="Đồng ý"
                    cancelText="Hủy"
                >
                    <Button type="link" size="small" icon={<SendOutlined />}>
                        Công bố
                    </Button>
                </Popconfirm>
            );
        }

        // Mở — PUBLISHED → OPEN
        if (status === 1) {
            buttons.push(
                <Button
                    key="open"
                    type="link"
                    size="small"
                    icon={<UnlockOutlined />}
                    onClick={() => callAction(record.packageID, 'open')}
                >
                    Mở nhận
                </Button>
            );
        }

        // Đóng — OPEN → CLOSED
        if (status === 2) {
            buttons.push(
                <Popconfirm
                    key="close"
                    title="Đóng nhận hồ sơ?"
                    onConfirm={() => callAction(record.packageID, 'close')}
                >
                    <Button type="link" size="small" icon={<LockOutlined />}>
                        Đóng
                    </Button>
                </Popconfirm>
            );
        }

        // Bắt đầu đánh giá — CLOSED → REVIEWING
        if (status === 3) {
            buttons.push(
                <Button
                    key="review"
                    type="link"
                    size="small"
                    onClick={() => callReview(record.packageID)}
                >
                    Đánh giá
                </Button>
            );
        }

        // Phê duyệt — REVIEWING → AWARDED, chỉ ADMIN/APPROVER
        if (status === 4 && isAdminOrApprover) {
            buttons.push(
                <Button
                    key="approve"
                    type="link"
                    size="small"
                    style={{ color: '#52c41a', fontWeight: 'bold' }}
                    onClick={() => {
                        setApprovingPackage(record);
                        setApproveModalOpen(true);
                    }}
                >
                    Phê duyệt
                </Button>
            );
        }

        // Ký hợp đồng — AWARDED → CONTRACTED, chỉ ADMIN/APPROVER
        if (status === 5 && isAdminOrApprover) {
            buttons.push(
                <Button
                    key="contract"
                    type="link"
                    size="small"
                    icon={<FileDoneOutlined />}
                    onClick={() => callContract(record.packageID)}
                >
                    Ký HĐ
                </Button>
            );
        }

        // Hoàn thành — CONTRACTED → COMPLETED
        if (status === 6) {
            buttons.push(
                <Button
                    key="complete"
                    type="link"
                    size="small"
                    icon={<CheckCircleOutlined />}
                    onClick={() => callComplete(record.packageID)}
                >
                    Hoàn thành
                </Button>
            );
        }

        // Hủy — chỉ ADMIN/APPROVER, không cho hủy khi đã COMPLETED/CANCELLED
        if (status !== 7 && status !== 8 && isAdminOrApprover) {
            buttons.push(
                <Popconfirm
                    key="cancel"
                    title="Hủy gói thầu con này?"
                    description="Hành động này không thể hoàn tác!"
                    onConfirm={() =>
                        callAction(record.packageID, 'cancel', { reason: 'Hủy theo yêu cầu' })
                    }
                    okText="Hủy gói"
                    okButtonProps={{ danger: true }}
                    cancelText="Không"
                >
                    <Button type="link" size="small" danger icon={<CloseCircleOutlined />}>
                        Hủy
                    </Button>
                </Popconfirm>
            );
        }

        return <Space size={0} wrap>{buttons}</Space>;
    };

    // ==================== TABLE COLUMNS ====================
    const columns = [
        {
            title: 'Mã',
            dataIndex: 'packageCode',
            key: 'packageCode',
            width: 130,
            render: (text) => text || <span style={{ color: '#bfbfbf' }}>—</span>,
        },
        {
            title: 'Tên gói con',
            dataIndex: 'packageName',
            key: 'packageName',
            render: (text) => <strong>{text}</strong>,
        },
        {
            title: 'Ngân sách',
            dataIndex: 'budget',
            key: 'budget',
            width: 140,
            render: (val) => (
                <span style={{ color: '#cf1322', fontWeight: 500 }}>
                    {val?.toLocaleString()} đ
                </span>
            ),
        },
        {
            title: 'Hạn nộp',
            dataIndex: 'bidClosingDate',
            key: 'bidClosingDate',
            width: 130,
            render: (date) =>
                date ? (
                    <span style={{ fontSize: 12 }}>
                        {new Date(date).toLocaleDateString('vi-VN')}
                    </span>
                ) : (
                    '—'
                ),
        },
        {
            title: 'Số hồ sơ',
            dataIndex: 'bidsCount',
            key: 'bidsCount',
            width: 80,
            align: 'center',
            render: (count) => (
                <strong style={{ color: count > 0 ? '#1890ff' : '#bfbfbf' }}>
                    {count ?? 0}
                </strong>
            ),
        },
        {
            title: 'Trạng thái',
            dataIndex: 'status',
            key: 'status',
            width: 140,
            render: (status) => <PackageStatusTag status={status} />,
        },
        {
            title: 'Nhà thầu trúng',
            dataIndex: 'winningVendorName',
            key: 'winningVendorName',
            width: 160,
            render: (name, record) =>
                name ? (
                    <Tooltip title={`${record.winningAmount?.toLocaleString()} VNĐ`}>
                        <Tag color="gold">{name}</Tag>
                    </Tooltip>
                ) : (
                    <span style={{ color: '#bfbfbf' }}>—</span>
                ),
        },
        {
            title: 'Hành động',
            key: 'actions',
            width: 280,
            render: (_, record) => renderActions(record),
        },
    ];

    return (
        <>
            <div
                style={{
                    marginBottom: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                <strong style={{ color: '#595959' }}>
                    Danh sách gói thầu con ({packages.length})
                </strong>
                {canCreate && (
                    <Button
                        type="primary"
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => {
                            setEditingPackage(null);
                            setFormModalOpen(true);
                        }}
                    >
                        Thêm gói con
                    </Button>
                )}
            </div>

            <Table
                dataSource={packages}
                rowKey="packageID"
                columns={columns}
                size="small"
                pagination={false}
                locale={{ emptyText: 'Chưa có gói thầu con nào' }}
            />

            {/* Modal tạo/sửa */}
            <PackageFormModal
                open={formModalOpen}
                onCancel={() => {
                    setFormModalOpen(false);
                    setEditingPackage(null);
                }}
                onSuccess={onReload}
                tenderId={tenderId}
                editingPackage={editingPackage}
                currentUserId={currentUser?.userId}
            />

            {/* Modal chi tiết */}
            <PackageDetailModal
                open={detailModalOpen}
                onCancel={() => setDetailModalOpen(false)}
                packageId={viewingPackageId}
                currentUser={currentUser}
                onApproveClick={(pkg) => {
                    setDetailModalOpen(false);
                    setApprovingPackage(pkg);
                    setApproveModalOpen(true);
                }}
            />

            {/* Modal phê duyệt */}
            <ApprovePackageModal
                open={approveModalOpen}
                onCancel={() => {
                    setApproveModalOpen(false);
                    setApprovingPackage(null);
                }}
                onSuccess={onReload}
                packageData={approvingPackage}
                currentUser={currentUser}
            />
        </>
    );
}
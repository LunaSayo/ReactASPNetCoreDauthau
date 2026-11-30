// import { Alert, Modal, Radio, Space, Table, Tag, message } from 'antd';
// import axios from 'axios';
// import { useEffect, useState } from 'react';

// /**
//  * Modal phê duyệt kết quả gói thầu con — chọn nhà thầu trúng.
//  * ÁP DỤNG NGUYÊN TẮC 4 MẮT:
//  *   - Người duyệt phải khác người tạo gói con
//  *   - Chỉ ADMIN hoặc APPROVER mới được duyệt
//  */
// export default function ApprovePackageModal({
//     open,
//     onCancel,
//     onSuccess,
//     packageData,
//     currentUser,
// }) {
//     const [bids, setBids] = useState([]);
//     const [selectedBidId, setSelectedBidId] = useState(null);
//     const [submitting, setSubmitting] = useState(false);

//     useEffect(() => {
//         if (open && packageData?.packageID) {
//             fetchBids();
//             setSelectedBidId(null);
//         }
//     }, [open, packageData]);

//     const fetchBids = async () => {
//         try {
//             const res = await axios.get(
//                 `https://localhost:7010/api/Bids/package/${packageData.packageID}`
//             );
//             setBids(res.data || []);
//         } catch (error) {
//             message.error('Không thể tải danh sách hồ sơ!');
//         }
//     };

//     // ✅ Kiểm tra nguyên tắc 4 mắt
//     const isSelfCreated =
//         packageData?.createdBy && currentUser?.userId === packageData.createdBy;

//     const handleApprove = async () => {
//         if (isSelfCreated) {
//             message.error('Nguyên tắc 4 mắt: Bạn không thể tự duyệt gói thầu do chính mình tạo!');
//             return;
//         }
//         if (!selectedBidId) {
//             message.warning('Vui lòng chọn 1 hồ sơ trúng thầu!');
//             return;
//         }

//         setSubmitting(true);
//         try {
//             await axios.post(
//                 `https://localhost:7010/api/TenderApprovals/${packageData.packageID}/approve`,
//                 {
//                     approverId: currentUser.userId,
//                     winningBidID: selectedBidId,
//                 }
//             );
//             message.success('Phê duyệt kết quả thành công!');
//             onSuccess?.();
//             onCancel?.();
//         } catch (error) {
//             console.error(error);
//             message.error(
//                 error.response?.data?.message ||
//                 `Lỗi ${error.response?.status}: Không thể phê duyệt!`
//             );
//         } finally {
//             setSubmitting(false);
//         }
//     };

//     return (
//         <Modal
//             title={`PHÊ DUYỆT KẾT QUẢ: ${packageData?.packageName || ''}`}
//             open={open}
//             onCancel={onCancel}
//             onOk={handleApprove}
//             okText="Xác nhận phê duyệt"
//             cancelText="Hủy"
//             okButtonProps={{ disabled: isSelfCreated || !selectedBidId, loading: submitting }}
//             width={800}
//         >
//             {isSelfCreated && (
//                 <Alert
//                     type="error"
//                     showIcon
//                     message="Nguyên tắc 4 mắt"
//                     description="Bạn là người tạo gói thầu này. Không thể tự phê duyệt — cần người khác có quyền APPROVER hoặc ADMIN duyệt."
//                     style={{ marginBottom: 16 }}
//                 />
//             )}

//             <Alert
//                 type="info"
//                 showIcon
//                 message="Chọn 1 hồ sơ dự thầu trúng thầu"
//                 description="Hồ sơ được chọn sẽ được đánh dấu là trúng thầu, các hồ sơ khác tự động bị loại."
//                 style={{ marginBottom: 16 }}
//             />

//             <Table
//                 dataSource={bids}
//                 rowKey={(r) => r.bidID || r.bidId}
//                 size="small"
//                 pagination={false}
//                 rowSelection={{
//                     type: 'radio',
//                     selectedRowKeys: selectedBidId ? [selectedBidId] : [],
//                     onChange: (keys) => setSelectedBidId(keys[0]),
//                 }}
//                 columns={[
//                     {
//                         title: 'Mã',
//                         dataIndex: 'bidId',
//                         key: 'bidId',
//                         render: (text, rec) => text || rec.bidID,
//                         width: 70,
//                     },
//                     {
//                         title: 'Nhà thầu',
//                         dataIndex: 'companyName',
//                         key: 'companyName',
//                         render: (text, rec) => (
//                             <span style={{ fontWeight: 500, color: '#1890ff' }}>
//                                 {text || `Nhà thầu #${rec.vendorId || rec.vendorID}`}
//                             </span>
//                         ),
//                     },
//                     {                  
//                         title: 'Giá chào (VNĐ)',
//                         dataIndex: 'bidAmount',
//                         key: 'bidAmount',
//                         render: (val) => (
//                             <strong style={{ color: '#cf1322' }}>
//                                 {val?.toLocaleString()}
//                             </strong>
//                         ),
//                     },
//                     {
//                         title: 'Ngày nộp',
//                         dataIndex: 'submissionDate',
//                         key: 'submissionDate',
//                         render: (date) =>
//                             date ? new Date(date).toLocaleString('vi-VN') : '—',
//                     },
//                 ]}
// qq q          />
//         </Modal>
//     );
// }
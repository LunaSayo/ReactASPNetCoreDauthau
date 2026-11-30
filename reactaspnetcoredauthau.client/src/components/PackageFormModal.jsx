import { Form, Input, Modal, DatePicker, InputNumber, message } from 'antd';
import axios from 'axios';
import { useEffect } from 'react';
import dayjs from 'dayjs';

/**
 * Modal tạo / sửa gói thầu con.
 * - Nếu `editingPackage` là null → tạo mới
 * - Nếu có dữ liệu → cập nhật
 */
export default function PackageFormModal({
    open,
    onCancel,
    onSuccess,
    tenderId,
    editingPackage = null,
    currentUserId,
}) {
    const [form] = Form.useForm();
    const isEditing = !!editingPackage;

    useEffect(() => {
        if (open) {
            if (isEditing) {
                form.setFieldsValue({
                    packageCode: editingPackage.packageCode,
                    packageName: editingPackage.packageName,
                    description: editingPackage.description,
                    budget: editingPackage.budget,
                    bidClosingDate: editingPackage.bidClosingDate ? dayjs(editingPackage.bidClosingDate) : null,
                    bidOpeningDate: editingPackage.bidOpeningDate ? dayjs(editingPackage.bidOpeningDate) : null,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, editingPackage, form, isEditing]);

    const handleSubmit = async (values) => {
        try {
            const payload = {
                tenderID: tenderId,
                packageCode: values.packageCode,
                packageName: values.packageName,
                description: values.description,
                budget: Number(values.budget),
                bidClosingDate: values.bidClosingDate ? values.bidClosingDate.toISOString() : null,
                bidOpeningDate: values.bidOpeningDate ? values.bidOpeningDate.toISOString() : null,
            };

            if (isEditing) {
                await axios.put(
                    `https://localhost:7010/api/TenderPackages/${editingPackage.packageID}`,
                    { ...payload, requesterId: currentUserId }
                );
                message.success('Cập nhật gói thầu con thành công!');
            } else {
                await axios.post('https://localhost:7010/api/TenderPackages', {
                    ...payload,
                    createdBy: currentUserId,
                });
                message.success('Tạo gói thầu con thành công!');
            }

            form.resetFields();
            onSuccess?.();
            onCancel?.();
        } catch (error) {
            console.error(error);
            message.error(
                error.response?.data?.message ||
                `Lỗi ${error.response?.status}: Không thể lưu gói thầu con!`
            );
        }
    };

    return (
        <Modal
            title={isEditing ? 'CHỈNH SỬA GÓI THẦU CON' : 'TẠO GÓI THẦU CON MỚI'}
            open={open}
            onCancel={() => {
                form.resetFields();
                onCancel?.();
            }}
            onOk={() => form.submit()}
            okText={isEditing ? 'Cập nhật' : 'Tạo mới'}
            cancelText="Hủy"
            width={650}
        >
            <Form form={form} layout="vertical" onFinish={handleSubmit}>
                <Form.Item
                    label="Mã gói con (tùy chọn)"
                    name="packageCode"
                >
                    <Input placeholder="VD: GT-2025-001-L01" />
                </Form.Item>

                <Form.Item
                    label="Tên gói thầu con"
                    name="packageName"
                    rules={[{ required: true, message: 'Vui lòng nhập tên gói con!' }]}
                >
                    <Input placeholder="VD: Móng trụ P1-P5" />
                </Form.Item>

                <Form.Item label="Mô tả" name="description">
                    <Input.TextArea rows={3} placeholder="Mô tả chi tiết gói con..." />
                </Form.Item>

                <Form.Item
                    label="Ngân sách (VNĐ)"
                    name="budget"
                    rules={[
                        { required: true, message: 'Vui lòng nhập ngân sách!' },
                        { type: 'number', min: 1, message: 'Ngân sách phải lớn hơn 0!' }
                    ]}
                >
                    <InputNumber
                        style={{ width: '100%' }}
                        placeholder="VD: 150000000"
                        formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                        parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                        min={1}
                    />
                </Form.Item>

                <Form.Item
                    label="Hạn nộp hồ sơ"
                    name="bidClosingDate"
                    rules={[{ required: true, message: 'Vui lòng chọn hạn nộp!' }]}
                >
                    <DatePicker
                        style={{ width: '100%' }}
                        showTime
                        format="DD/MM/YYYY HH:mm"
                        placeholder="Chọn ngày giờ đóng thầu"
                    />
                </Form.Item>

                <Form.Item
                    label="Ngày mở thầu (tùy chọn)"
                    name="bidOpeningDate"
                >
                    <DatePicker
                        style={{ width: '100%' }}
                        showTime
                        format="DD/MM/YYYY HH:mm"
                        placeholder="Chọn ngày giờ mở thầu"
                    />
                </Form.Item>
            </Form>
        </Modal>
    );
}
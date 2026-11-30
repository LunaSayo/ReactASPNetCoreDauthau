import { Tag } from 'antd';
import {
    FileTextOutlined,    // 0 DRAFT
    NotificationOutlined, // 1 PUBLISHED
    UnlockOutlined,      // 2 OPEN
    LockOutlined,        // 3 CLOSED
    SearchOutlined,      // 4 REVIEWING
    TrophyOutlined,      // 5 AWARDED
    FileDoneOutlined,    // 6 CONTRACTED
    CheckCircleOutlined, // 7 COMPLETED
    CloseCircleOutlined, // 8 CANCELLED
} from '@ant-design/icons';

/**
 * Hiển thị trạng thái gói thầu con với màu sắc trực quan.
 *
 * 0 = DRAFT        — Nháp
 * 1 = PUBLISHED    — Đã công bố
 * 2 = OPEN         — Đang nhận hồ sơ
 * 3 = CLOSED       — Đã đóng nhận hồ sơ
 * 4 = REVIEWING    — Đang đánh giá
 * 5 = AWARDED      — Đã chọn nhà thầu
 * 6 = CONTRACTED   — Đã ký hợp đồng
 * 7 = COMPLETED    — Hoàn thành
 * 8 = CANCELLED    — Đã hủy
 */
export default function PackageStatusTag({ status, showIcon = true }) {
    const statusMap = {
        0: { text: 'Nháp', color: 'default', icon: <FileTextOutlined /> },
        1: { text: 'Đã công bố', color: 'blue', icon: <NotificationOutlined /> },
        2: { text: 'Đang mở', color: 'green', icon: <UnlockOutlined /> },
        3: { text: 'Đã đóng', color: 'orange', icon: <LockOutlined /> },
        4: { text: 'Đang đánh giá', color: 'gold', icon: <SearchOutlined /> },
        5: { text: 'Đã chọn thầu', color: 'purple', icon: <TrophyOutlined /> },
        6: { text: 'Đã ký HĐ', color: 'cyan', icon: <FileDoneOutlined /> },
        7: { text: 'Hoàn thành', color: 'success', icon: <CheckCircleOutlined /> },
        8: { text: 'Đã hủy', color: 'red', icon: <CloseCircleOutlined /> },
    };

    const info = statusMap[status] ?? { text: 'Không rõ', color: 'default', icon: null };

    return (
        <Tag color={info.color} icon={showIcon ? info.icon : null}>
            {info.text}
        </Tag>
    );
}
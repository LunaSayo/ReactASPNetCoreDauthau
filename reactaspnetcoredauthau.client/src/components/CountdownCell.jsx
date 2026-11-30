import { ClockCircleOutlined } from '@ant-design/icons';
import { Tag } from 'antd';
import { useEffect, useState } from 'react';

// Hiển thị đếm ngược thời gian còn lại đến hạn nộp hồ sơ của 1 gói thầu.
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


export default CountdownCell;

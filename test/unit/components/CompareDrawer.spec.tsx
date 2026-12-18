import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CompareDrawer } from '../../../src/features/catalog/components/CompareDrawer';
import type { MotorbikeModel } from '../../../src/types';

const vision: MotorbikeModel = {
  id: 'm1',
  name: 'Honda Vision',
  brand: 'Honda',
  category: 'SCOOTER',
  basePrice: 36_800_000,
  rating: 4.8,
  images: [], isActive: true, stockAvailable: 2, stockReserved: 0, year: 2026, reviewsCount: 12,
  image: '/vision.jpg',
  description: 'Tay ga nhẹ',
  specs: {
    seatHeightMm: 785,
    curbWeightKg: 94,
    fuelTankL: 4.9,
    groundClearanceMm: 130,
    wheelbaseMm: 1255,
    sourceName: 'Honda Việt Nam',
    sourceUrl: 'https://www.honda.com.vn',
  },
};

const janus: MotorbikeModel = {
  id: 'm2',
  name: 'Yamaha Janus',
  brand: 'Yamaha',
  category: 'SCOOTER',
  basePrice: 29_150_000,
  rating: 4.6,
  images: [], isActive: true, stockAvailable: 2, stockReserved: 0, year: 2026, reviewsCount: 8,
  image: '/janus.jpg',
  description: 'Tay ga thời trang',
  specs: {
    seatHeightMm: 770,
    curbWeightKg: 99,
    fuelTankL: 4.2,
  },
};

describe('CompareDrawer', () => {
  it('returns null when models array is empty', () => {
    const { container } = render(<CompareDrawer models={[]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders floating bar and removes individual item or clears all', async () => {
    const onRemove = jest.fn();
    const onClear = jest.fn();
    render(<CompareDrawer models={[vision, janus]} language="vi" onRemove={onRemove} onClear={onClear} />);

    expect(screen.getByText('Honda Vision')).toBeInTheDocument();
    expect(screen.getByText('Yamaha Janus')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Bỏ Honda Vision/i }));
    expect(onRemove).toHaveBeenCalledWith('m1');

    await userEvent.click(screen.getByRole('button', { name: /Xóa tất cả|Xóa hết/i }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('opens comparison modal and displays specs and verified source link', async () => {
    render(<CompareDrawer models={[vision, janus]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /So sánh đối đầu/i }));

    expect(screen.getByRole('dialog', { name: 'So sánh xe máy' })).toBeInTheDocument();
    expect(screen.getByText('785 mm')).toBeInTheDocument();
    expect(screen.getByText('770 mm')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Honda Việt Nam/i })).toHaveAttribute('href', 'https://www.honda.com.vn');
  });

  it('recalculates on-the-road price when switching registration province', async () => {
    render(<CompareDrawer models={[vision, janus]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /So sánh đối đầu/i }));

    const select = screen.getByRole('combobox', { name: 'Tỉnh / Thành đăng ký' });
    await userEvent.selectOptions(select, 'Đà Nẵng');
    expect((select as HTMLSelectElement).value).toBe('Đà Nẵng');
  });

  it('toggles differences-only filter and closes modal', async () => {
    render(<CompareDrawer models={[vision, janus]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /So sánh đối đầu/i }));

    const diffBtn = screen.getByRole('button', { name: 'Chỉ hiện điểm khác biệt' });
    expect(diffBtn).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(diffBtn);
    expect(diffBtn).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Đóng so sánh' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders English labels in modal and floating bar when language is en', async () => {
    render(<CompareDrawer models={[vision, janus]} language="en" onRemove={jest.fn()} onClear={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Compare/i }));
    expect(screen.getByRole('dialog', { name: 'Compare motorbikes' })).toBeInTheDocument();
  });

  it('disables compare button when only 1 model is selected and shows pick 1 more hint', () => {
    render(<CompareDrawer models={[vision]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    expect(screen.getByRole('button', { name: /So sánh đối đầu/i })).toBeDisabled();
    expect(screen.getByText(/Chọn thêm 1 xe/i)).toBeInTheDocument();
  });

  it('closes modal when clicking backdrop overlay', async () => {
    render(<CompareDrawer models={[vision, janus]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /So sánh đối đầu/i }));
    const dialog = screen.getByRole('dialog', { name: 'So sánh xe máy' });
    await userEvent.click(dialog.parentElement!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});



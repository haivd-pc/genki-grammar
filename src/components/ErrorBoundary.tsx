import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isQuotaError = this.state.errorMessage.includes('Quota exceeded');

    return (
      <div className="min-h-screen bg-paper text-ink flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface paper-sheet border border-hairline rounded-2xl p-6 sm:p-7 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-ochre-tint border border-ochre-border text-ochre-ink flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="font-serif text-lg font-semibold text-ink">
                Đã xảy ra gián đoạn
              </h1>
              <p className="text-sm text-ink-secondary leading-relaxed">
                {isQuotaError
                  ? 'Hệ thống đã chạm giới hạn lượt đọc miễn phí trong ngày của Firestore. Hạn mức sẽ tự động đặt lại vào ngày mai.'
                  : 'Ứng dụng gặp sự cố tạm thời khi xử lý dữ liệu. Tiến độ lưu trên trình duyệt vẫn được bảo toàn.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-surface bg-indigo-ink hover:bg-indigo-ink-hover rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Tải lại trang</span>
          </button>
        </div>
      </div>
    );
  }
}

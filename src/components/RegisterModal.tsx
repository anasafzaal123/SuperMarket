import { CheckCircle2, CreditCard, Banknote, ScanBarcode, X, RotateCcw } from 'lucide-react';
import { evaluateChangeGiven, type ActiveCustomerOrder } from '../game/shopEconomy';

interface RegisterModalProps {
  order: ActiveCustomerOrder | null;
  queueCount: number;
  onScanItem: (itemId: string) => void;
  onScanNext: () => void;
  onAddChangeCents: (cents: number) => void;
  onClearChange: () => void;
  onCompletePayment: () => void;
  onClose: () => void;
}

const DENOMINATIONS: Array<{ label: string; cents: number; isBill: boolean }> = [
  { label: '+$20', cents: 2000, isBill: true },
  { label: '+$10', cents: 1000, isBill: true },
  { label: '+$5', cents: 500, isBill: true },
  { label: '+$1', cents: 100, isBill: true },
  { label: '+25¢', cents: 25, isBill: false },
  { label: '+10¢', cents: 10, isBill: false },
  { label: '+5¢', cents: 5, isBill: false },
  { label: '+1¢', cents: 1, isBill: false },
];

export function RegisterModal({
  order,
  queueCount,
  onScanItem,
  onScanNext,
  onAddChangeCents,
  onClearChange,
  onCompletePayment,
  onClose,
}: RegisterModalProps) {
  const allScanned = order ? order.items.every((item) => item.scanned) : false;
  const scannedCount = order ? order.items.filter((item) => item.scanned).length : 0;
  const changeCheck =
    order && order.paymentMethod === 'cash'
      ? evaluateChangeGiven(order.changeDue, order.changeGivenCents)
      : null;

  const canComplete = Boolean(
    order && allScanned && (order.paymentMethod === 'card' || changeCheck?.ok)
  );

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 16, 13, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Checkout Register Lane 1"
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-md shadow-2xl overflow-hidden text-[#f5f2ea]"
        style={{
          backgroundColor: '#14211b',
          border: '1px solid rgba(212, 166, 82, 0.34)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#101a15] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ScanBarcode className="w-5 h-5 text-[#d4a652] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-lg leading-tight truncate">
                Checkout Lane 1
              </h2>
              <div className="text-xs text-[#b5c9bc] flex items-center gap-2">
                {order ? (
                  <>
                    <span className="text-[#f5f2ea] font-medium">{order.customerName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase tracking-wider font-mono-num">
                      {order.paymentMethod}
                    </span>
                  </>
                ) : (
                  <span>Ready for next customer</span>
                )}
                {queueCount > 1 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{queueCount - 1} waiting in line</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close register"
            onClick={onClose}
            className="p-2 rounded hover:bg-white/10 text-[#c9d6cd] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {!order ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <ScanBarcode className="w-10 h-10 text-[#d4a652]/60 mb-3" />
            <h3 className="font-display font-semibold text-lg mb-1">
              Waiting for customer at Checkout Lane 1…
            </h3>
            <p className="text-sm text-[#b5c9bc] max-w-sm mb-6">
              Shoppers are browsing the aisles. Keep shelves stocked and prices fair to speed up
              checkout traffic.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded bg-[#f4efe4] text-[#142920] font-semibold text-sm hover:bg-white transition-colors cursor-pointer"
            >
              Back to Store Floor
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10">
            {/* Left column: Conveyor Belt & Scanner */}
            <div className="p-4 sm:p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase tracking-wider text-[#b5c9bc] font-medium">
                  Belt Items ({scannedCount}/{order.items.length})
                </span>
                <div className="flex items-center gap-2 text-xs font-mono-num">
                  <span className="text-[#b5c9bc]">Patience</span>
                  <div className="w-20 h-2 rounded-sm bg-black/40 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.max(0, Math.min(100, order.patience))}%`,
                        backgroundColor:
                          order.patience > 60
                            ? '#56a67c'
                            : order.patience > 30
                              ? '#d4a652'
                              : '#d65d4f',
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 max-h-64 md:max-h-72 overflow-y-auto pr-1 mb-4 flex-1">
                {order.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.scanned}
                    onClick={() => onScanItem(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded border text-left transition-colors ${
                      item.scanned
                        ? 'bg-[#193327]/65 border-[#56a67c]/35 text-[#cde0d4] cursor-default'
                        : 'bg-black/25 border-white/12 hover:border-[#d4a652] hover:bg-[#1e3128] text-[#f5f2ea] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.scanned ? (
                        <CheckCircle2 className="w-4 h-4 text-[#56a67c] shrink-0" />
                      ) : (
                        <ScanBarcode className="w-4 h-4 text-[#d4a652] shrink-0" />
                      )}
                      <span className="text-sm font-medium truncate">{item.name}</span>
                    </div>
                    <span className="text-sm font-mono-num shrink-0 ml-3">
                      ${item.unitPrice.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={allScanned}
                onClick={onScanNext}
                className={`w-full py-3 rounded font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                  allScanned
                    ? 'bg-[#1f3b2e] text-[#9ec4ae] cursor-default'
                    : 'bg-[#d4a652] text-[#142920] hover:bg-[#e3ba6c] cursor-pointer'
                }`}
              >
                <ScanBarcode className="w-4 h-4" />
                {allScanned ? 'All Items Scanned' : 'Scan Next Item [Space]'}
              </button>
            </div>

            {/* Right column: Totals & Payment Terminal */}
            <div className="p-4 sm:p-5 flex flex-col justify-between bg-[#101c17]">
              <div>
                {/* Receipt Totals */}
                <div className="p-4 rounded bg-[#0c1411] border border-white/10 font-mono-num mb-4">
                  <div className="flex justify-between text-xs text-[#b5c9bc] mb-1">
                    <span>Subtotal</span>
                    <span>${order.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#b5c9bc] mb-2">
                    <span>Sales Tax (8.25%)</span>
                    <span>${order.tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-baseline pt-2 border-t border-white/10">
                    <span className="text-sm font-sans font-semibold text-[#f5f2ea]">
                      Total Due
                    </span>
                    <span className="text-2xl font-bold text-[#e7c976]">
                      ${order.total.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Payment Method Area */}
                {order.paymentMethod === 'card' ? (
                  <div className="p-4 rounded border border-[#56a67c]/35 bg-[#152820] mb-4">
                    <div className="flex items-center gap-2.5 mb-2">
                      <CreditCard className="w-5 h-5 text-[#7cc49b]" />
                      <span className="font-display font-semibold text-base">Card Terminal</span>
                    </div>
                    <p className="text-xs text-[#cde0d4] leading-relaxed">
                      Customer tapped contactless card for exact total{' '}
                      <span className="font-mono-num font-semibold text-white">
                        ${order.total.toFixed(2)}
                      </span>
                      .
                    </p>
                    <div className="mt-3 text-xs font-mono-num text-[#9ec4ae]">
                      {allScanned ? 'STATUS: READY TO APPROVE' : 'STATUS: FINISH SCANNING ITEMS'}
                    </div>
                  </div>
                ) : (
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#b5c9bc] font-medium">
                        <Banknote className="w-4 h-4 text-[#d4a652]" />
                        <span>Cash Payment</span>
                      </div>
                      <button
                        type="button"
                        onClick={onClearChange}
                        className="flex items-center gap-1 text-xs text-[#b5c9bc] hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Clear
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-3 rounded bg-black/30 border border-white/10 font-mono-num text-xs mb-3">
                      <div>
                        <div className="text-[10px] text-[#9fb5a7] uppercase">Handed</div>
                        <div className="text-sm font-semibold text-white">
                          ${order.cashTendered.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9fb5a7] uppercase">Change Due</div>
                        <div className="text-sm font-semibold text-[#e7c976]">
                          ${order.changeDue.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#9fb5a7] uppercase">Selected</div>
                        <div className="text-sm font-semibold text-[#7cc49b]">
                          ${(order.changeGivenCents / 100).toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 mb-2.5">
                      {DENOMINATIONS.map((denom) => (
                        <button
                          key={denom.label}
                          type="button"
                          onClick={() => onAddChangeCents(denom.cents)}
                          className={`py-2 px-1 rounded text-xs font-mono-num font-semibold border transition-colors cursor-pointer ${
                            denom.isBill
                              ? 'bg-[#1c362a] border-[#56a67c]/35 text-[#e4f2e9] hover:bg-[#244737]'
                              : 'bg-[#2a2720] border-[#d4a652]/35 text-[#f2dfb3] hover:bg-[#383329]'
                          }`}
                        >
                          {denom.label}
                        </button>
                      ))}
                    </div>

                    {changeCheck && (
                      <div
                        className={`text-xs font-medium px-3 py-1.5 rounded ${
                          changeCheck.exact
                            ? 'bg-[#1b3a2b] text-[#9be0b9]'
                            : changeCheck.ok
                              ? 'bg-[#382f1b] text-[#f0d08a]'
                              : 'bg-[#3b201c] text-[#f2a89e]'
                        }`}
                      >
                        {changeCheck.message}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!canComplete}
                onClick={onCompletePayment}
                className={`w-full py-3 rounded font-semibold text-sm transition-colors ${
                  canComplete
                    ? 'bg-[#f4efe4] text-[#142920] hover:bg-white cursor-pointer'
                    : 'bg-white/10 text-white/40 cursor-not-allowed'
                }`}
              >
                {order.paymentMethod === 'card'
                  ? 'Approve Card Payment'
                  : 'Give Change & Complete Sale'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { FormEvent, useEffect, useMemo, useState } from "react";
import { User } from "firebase/auth";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import Layout from "../components/Layout";
import { api, PerformanceListItem } from "../lib/api";
import {
  Chip,
  FieldLabel,
  PrimaryButton,
  SectionCard,
  TextAreaField,
  TextField,
} from "../components/ui";
import { storage } from "../lib/firebase";

type Props = {
  user: User;
};

type ReceiptAttachmentState = {
  file: File | null;
  name: string;
};

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M6 6l1 14h10l1-14" />
      <path d="M10 11v5" />
      <path d="M14 11v5" />
    </svg>
  );
}

export default function PerformancePage({ user }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const [paymentType, setPaymentType] = useState<"CARD" | "CASH">("CARD");
  const [performanceDate, setPerformanceDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [productName, setProductName] = useState("");
  const [terminalNumber, setTerminalNumber] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [cardCompany, setCardCompany] = useState("");
  const [approvalNumber, setApprovalNumber] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [depositorName, setDepositorName] = useState("");
  const [receipt, setReceipt] = useState<ReceiptAttachmentState>({ file: null, name: "" });
  const [ocrRaw, setOcrRaw] = useState("");
  const [status, setStatus] = useState("");
  const [performances, setPerformances] = useState<PerformanceListItem[]>([]);
  const [listStatus, setListStatus] = useState("불러오는 중...");

  const isCard = paymentType === "CARD";
  const attachmentLabel = useMemo(() => receipt.name || "영수증 첨부", [receipt.name]);

  const loadPerformances = async () => {
    try {
      setListStatus("불러오는 중...");
      const token = await user.getIdToken();
      const result = await api.listPerformances(token, 10);
      setPerformances(result.performances);
      setListStatus(result.performances.length ? "" : "등록된 실적이 없습니다.");
    } catch {
      setListStatus("실적 목록을 불러오지 못했습니다.");
    }
  };

  useEffect(() => {
    void loadPerformances();
  }, []);

  const handleExtract = async () => {
    if (!receipt.file) {
      setStatus("영수증 이미지를 선택해 주세요.");
      return;
    }

    setStatus("이미지 업로드 및 OCR 실행 중...");
    const path = `receipts/${user.uid}/${Date.now()}_${receipt.file.name}`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, receipt.file);
    const imageUrl = await getDownloadURL(storageRef);

    const extracted = await api.extractReceipt({ imageUrl, paymentType });

    if (extracted.paidAmount) setAmount(String(extracted.paidAmount));
    if (extracted.merchantName) setProductName(extracted.merchantName);
    if (extracted.bankName) setBankName(extracted.bankName);
    if (extracted.depositorName) setDepositorName(extracted.depositorName);
    if (extracted.approvalNumber) setApprovalNumber(extracted.approvalNumber);

    setOcrRaw(extracted.rawText ?? "");
    setStatus("OCR 반영 완료");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("저장 중...");
    const token = await user.getIdToken();

    await api.savePerformance(
      {
        performanceDate,
        paymentType,
        amount: Number(amount),
        customerName,
        productName,
        bankName: paymentType === "CASH" ? bankName : null,
        depositorName: paymentType === "CASH" ? depositorName : null,
      },
      token
    );

    setStatus("실적 저장 완료");
    await loadPerformances();
  };

  return (
    <Layout title="실적입력">
      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-sm space-y-3 pb-24">
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-600">Mobile Entry</p>
              <h3 className="mt-1 text-base font-bold text-slate-800">실적 입력</h3>
            </div>
            <Chip tone="teal">모바일</Chip>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPaymentType("CARD")}
              className={`rounded-xl px-3 py-1.5 text-sm font-bold transition ${
                paymentType === "CARD" ? "bg-white text-teal-700 shadow-sm" : "text-slate-500"
              }`}
            >
              카드
            </button>
            <button
              type="button"
              onClick={() => setPaymentType("CASH")}
              className={`rounded-xl px-3 py-1.5 text-sm font-bold transition ${
                paymentType === "CASH" ? "bg-white text-teal-700 shadow-sm" : "text-slate-500"
              }`}
            >
              현금
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <FieldLabel>실적일자</FieldLabel>
                <TextField type="date" value={performanceDate} onChange={(e) => setPerformanceDate(e.target.value)} />
              </div>
              <div className="min-w-0">
                <FieldLabel>고객명</FieldLabel>
                <TextField value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="성함" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <FieldLabel>상품명</FieldLabel>
                <TextField value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="상품명" />
              </div>
              <div className="min-w-0">
                <FieldLabel>계약 금액</FieldLabel>
                <TextField value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" placeholder="0" />
              </div>
            </div>
          </div>
        </section>

        <SectionCard
          title="결제정보"
          subtitle={isCard ? "카드 결제 정보를 입력합니다." : "현금 결제 정보를 입력합니다."}
          action={<Chip tone="blue">{isCard ? "카드결제 1" : "현금결제 1"}</Chip>}
        >
          {isCard ? (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-800">카드결제 1</p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">결제금액</span>
                    <TextField
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      inputMode="numeric"
                      className="w-24 bg-white text-right"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <FieldLabel>단말기번호</FieldLabel>
                    <TextField value={terminalNumber} onChange={(e) => setTerminalNumber(e.target.value)} placeholder="단말기번호" />
                  </div>
                  <div>
                    <FieldLabel>일련번호</FieldLabel>
                    <TextField value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} placeholder="일련번호" />
                  </div>
                  <div>
                    <FieldLabel>카드사</FieldLabel>
                    <TextField value={cardCompany} onChange={(e) => setCardCompany(e.target.value)} placeholder="카드사" />
                  </div>
                  <div>
                    <FieldLabel>승인번호</FieldLabel>
                    <TextField value={approvalNumber} onChange={(e) => setApprovalNumber(e.target.value)} placeholder="승인번호" />
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>카드번호</FieldLabel>
                    <TextField value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} placeholder="카드번호 (**** 형식 가능)" />
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_38px_38px]">
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                    onClick={() => document.getElementById("receipt-upload")?.click()}
                  >
                    영수증 첨부
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-700 shadow-sm transition hover:bg-teal-100"
                    onClick={handleExtract}
                    aria-label="영수증 보기"
                  >
                    <EyeIcon />
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 shadow-sm transition hover:bg-rose-100"
                    onClick={() => {
                      setReceipt({ file: null, name: "" });
                      setOcrRaw("");
                      setStatus("영수증 첨부가 삭제되었습니다.");
                    }}
                    aria-label="첨부 삭제"
                  >
                    <TrashIcon />
                  </button>
                </div>

                <input
                  id="receipt-upload"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setReceipt({ file, name: file?.name ?? "" });
                  }}
                />

                <div className="mt-2.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600">
                  {attachmentLabel}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <FieldLabel>입금 기관</FieldLabel>
                <TextField value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="입금 기관" />
              </div>
              <div>
                <FieldLabel>입금자명</FieldLabel>
                <TextField value={depositorName} onChange={(e) => setDepositorName(e.target.value)} placeholder="입금자명" />
              </div>
              <div>
                <FieldLabel>영수증 첨부</FieldLabel>
                <input
                  type="file"
                  accept="image/*"
                  className="block w-full rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-teal-700 file:font-semibold hover:bg-slate-100"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setReceipt({ file, name: file?.name ?? "" });
                  }}
                />
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title="OCR 원문" subtitle="추출된 결과는 수정할 수 있습니다.">
          <TextAreaField
            className="h-32 resize-none"
            value={ocrRaw}
            onChange={(e) => setOcrRaw(e.target.value)}
            placeholder="OCR 결과가 여기에 표시됩니다."
          />
        </SectionCard>

        <SectionCard title="실적목록" subtitle={listStatus || "최근 실적을 확인합니다."} action={<Chip tone="slate">최근 10건</Chip>}>
          <div className="space-y-1">
            {performances.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-center text-sm text-slate-500">
                {listStatus || "등록된 실적이 없습니다."}
              </div>
            ) : (
              performances.map((item) => (
                <div key={item.performance_id} className="rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <Chip tone={item.payment_type === "CARD" ? "teal" : "blue"}>{item.payment_type}</Chip>
                        <p className="truncate text-sm font-bold text-slate-800">{item.customer_name}</p>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">{item.product_name || "상품명 없음"}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">실적일자 {item.performance_date}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold leading-none tracking-tight text-teal-700">{Number(item.amount).toLocaleString("ko-KR")}원</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{item.bank_name ?? item.depositor_name ?? ""}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </SectionCard>

        <div className="sticky bottom-3 z-10 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-lg backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Save Now</p>
              <p className="text-xs font-bold text-slate-800">실적과 OCR 원문을 함께 저장합니다.</p>
            </div>
            <PrimaryButton type="submit" className="min-w-20 px-4 py-2">
              등록하기
            </PrimaryButton>
          </div>
        </div>

        {status && <p className="px-1 text-sm text-slate-600">{status}</p>}
      </form>
    </Layout>
  );
}

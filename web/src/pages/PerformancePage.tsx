import { FormEvent, useState } from "react";
import { User } from "firebase/auth";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import Layout from "../components/Layout";
import { api } from "../lib/api";
import { storage } from "../lib/firebase";

type Props = {
  user: User;
};

export default function PerformancePage({ user }: Props) {
  const [paymentType, setPaymentType] = useState<"CARD" | "CASH">("CARD");
  const [amount, setAmount] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [productName, setProductName] = useState("");
  const [bankName, setBankName] = useState("");
  const [depositorName, setDepositorName] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [ocrRaw, setOcrRaw] = useState("");
  const [status, setStatus] = useState("");

  const handleExtract = async () => {
    if (!receiptFile) {
      setStatus("영수증 이미지를 선택해 주세요.");
      return;
    }

    setStatus("이미지 업로드 및 OCR 실행 중...");
    const path = `receipts/${user.uid}/${Date.now()}_${receiptFile.name}`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, receiptFile);
    const imageUrl = await getDownloadURL(storageRef);

    const extracted = await api.extractReceipt({ imageUrl, paymentType });

    if (extracted.paidAmount) {
      setAmount(String(extracted.paidAmount));
    }
    if (extracted.merchantName) {
      setProductName(extracted.merchantName);
    }
    if (extracted.bankName) {
      setBankName(extracted.bankName);
    }
    if (extracted.depositorName) {
      setDepositorName(extracted.depositorName);
    }

    setOcrRaw(extracted.rawText ?? "");
    setStatus("OCR 반영 완료");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("저장 중...");
    const token = await user.getIdToken();

    await api.savePerformance({
      paymentType,
      amount: Number(amount),
      customerName,
      productName,
      bankName: paymentType === "CASH" ? bankName : null,
      depositorName: paymentType === "CASH" ? depositorName : null,
    }, token);

    setStatus("실적 저장 완료");
  };

  return (
    <Layout title="앱 실적 입력">
      <form onSubmit={handleSubmit} className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-lg font-semibold">기본 정보</h3>
          <label className="mb-2 block text-sm">결제 유형</label>
          <select
            value={paymentType}
            onChange={(e) => setPaymentType(e.target.value as "CARD" | "CASH")}
            className="mb-3 w-full rounded-md border border-slate-300 p-2"
          >
            <option value="CARD">카드</option>
            <option value="CASH">현금</option>
          </select>

          <input
            className="mb-3 w-full rounded-md border border-slate-300 p-2"
            placeholder="고객명"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
          <input
            className="mb-3 w-full rounded-md border border-slate-300 p-2"
            placeholder="상품명"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
          />
          <input
            className="w-full rounded-md border border-slate-300 p-2"
            placeholder="계약 금액"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-lg font-semibold">증빙/OCR</h3>
          <input
            type="file"
            accept="image/*"
            className="mb-3 w-full text-sm"
            onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
          />

          <button
            type="button"
            onClick={handleExtract}
            className="mb-3 rounded-md bg-brand-500 px-3 py-2 text-sm font-semibold text-white"
          >
            영수증 읽기
          </button>

          {paymentType === "CASH" && (
            <div className="space-y-2">
              <input
                className="w-full rounded-md border border-slate-300 p-2"
                placeholder="입금 기관"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />
              <input
                className="w-full rounded-md border border-slate-300 p-2"
                placeholder="입금자명"
                value={depositorName}
                onChange={(e) => setDepositorName(e.target.value)}
              />
            </div>
          )}

          <textarea
            className="mt-3 h-32 w-full rounded-md border border-slate-300 p-2 text-xs"
            placeholder="OCR 원문"
            value={ocrRaw}
            onChange={(e) => setOcrRaw(e.target.value)}
          />
        </section>

        <div className="lg:col-span-2 flex items-center gap-3">
          <button
            type="submit"
            className="rounded-md bg-brand-700 px-4 py-2 font-semibold text-white"
          >
            등록하기
          </button>
          <span className="text-sm text-slate-600">{status}</span>
        </div>
      </form>
    </Layout>
  );
}

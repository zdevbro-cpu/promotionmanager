import { FormEvent, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from "firebase/auth";
import { auth, firebaseError } from "./lib/firebase";
import { api, AppUser } from "./lib/api";
import DashboardPage from "./pages/DashboardPage";
import PerformancePage from "./pages/PerformancePage";
import PromotionPage from "./pages/PromotionPage";

function FirebaseSetupScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-lg rounded-xl border border-amber-300 bg-white p-6 shadow-lg">
        <h1 className="text-2xl font-bold text-slate-800">프로모션매니저 설정 오류</h1>
        <p className="mt-3 text-sm text-slate-700">
          Firebase 설정값을 확인하지 못해 화면을 시작할 수 없습니다.
        </p>
        <p className="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">{firebaseError}</p>
      </div>
    </div>
  );
}

function LoginScreen() {
  const [email, setEmail] = useState("user1@las.com");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");

  const loginWithEmail = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setError("로그인 실패: 이메일/비밀번호를 확인해 주세요.");
    }
  };

  const loginWithGoogle = async () => {
    setError("");
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch {
      setError("Google 로그인 실패");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
        <h1 className="mb-3 text-2xl font-bold text-slate-800">프로모션매니저 로그인</h1>
        <p className="mb-5 text-sm text-slate-600">이메일/비밀번호 또는 Google 계정을 사용합니다.</p>
        <form onSubmit={loginWithEmail} className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-md border border-slate-300 p-3"
            placeholder="이메일"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-md border border-slate-300 p-3"
            placeholder="비밀번호"
          />
          <button
            type="submit"
            className="w-full rounded-md bg-brand-700 px-4 py-3 font-semibold text-white hover:bg-brand-900"
          >
            이메일 로그인
          </button>
        </form>
        <button
          type="button"
          onClick={loginWithGoogle}
          className="mt-3 w-full rounded-md bg-brand-500 px-4 py-3 font-semibold text-white hover:bg-brand-700"
        >
          Google 로그인
        </button>
        {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (firebaseError) {
      setLoading(false);
      return;
    }

    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setLoading(false);

      if (!nextUser) {
        setAppUser(null);
        return;
      }

      try {
        const token = await nextUser.getIdToken();
        const result = await api.getMe(token);
        setAppUser(result.user);
      } catch {
        setAppUser(null);
      }
    });
  }, []);

  if (firebaseError) {
    return <FirebaseSetupScreen />;
  }

  if (loading) {
    return <div className="p-10">로딩 중...</div>;
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <div>
      <div className="fixed bottom-4 right-4 z-50">
        <button
          type="button"
          onClick={() => signOut(auth)}
          className="rounded-md bg-slate-800 px-3 py-2 text-sm text-white"
        >
          로그아웃
        </button>
      </div>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/performance" element={<PerformancePage user={user} />} />
        <Route path="/promotions" element={<PromotionPage user={user} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {appUser && (
        <div className="fixed left-4 bottom-4 rounded-md bg-white/90 px-3 py-2 text-xs shadow">
          {appUser.email} / {appUser.roles.join(", ")}
        </div>
      )}
    </div>
  );
}

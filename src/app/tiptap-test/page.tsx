'use client';

import React, { useState, useEffect } from 'react';
import TipTapEditor from '@/components/TipTapEditor';
import { encryptText, decryptText } from '@/lib/crypto';

export default function TipTapTestPage() {
    const initialData = `# 端到端加密 (E2EE) 筆記實測

這段內容在瀏覽器本機即時被 **AES-256** 加密。

* 零知識架構：伺服器只會看見亂碼
* 只有掌握密鑰的客戶端能還原
`;

    // 狀態管理
    const [markdown, setMarkdown] = useState<string>(initialData);
    const [secretKey, setSecretKey] = useState<string>('MySecretKey123!');
    const [encryptedData, setEncryptedData] = useState<string>('');
    const [decryptedData, setDecryptedData] = useState<string>('');

    // 當 Markdown 或密碼改變時，觸發前端 AES 加密與解密
    useEffect(() => {
        if (!secretKey) {
            setEncryptedData('（請輸入密碼以進行加密）');
            setDecryptedData('');
            return;
        }

        // 1. 本地 AES 加密 (產生密文)
        const cipher = encryptText(markdown, secretKey);
        setEncryptedData(cipher);

        // 2. 本地 AES 解密 (驗證是否能完整還原)
        const plain = decryptText(cipher, secretKey);
        setDecryptedData(plain);
    }, [markdown, secretKey]);

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900 p-8">
            <div className="max-w-7xl mx-auto space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                        TipTap 編輯器 × CryptoJS 端到端加密流程驗證
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        驗證從「所見即所得編輯」➔「純 Markdown 序列化」➔「AES 本地加密」➔「AES 解密還原」的全流程
                    </p>
                </div>

                {/* 密鑰控制列 */}
                <div className="flex items-center gap-4 p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                        測試端對端加密金鑰 (Passphrase)：
                    </label>
                    <input
                        type="text"
                        value={secretKey}
                        onChange={(e) => setSecretKey(e.target.value)}
                        className="flex-1 max-w-md px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="請輸入解密密碼"
                    />
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                        ● 即時端對端加密保護中
                    </span>
                </div>

                {/* 三欄對照區 */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* 第 1 欄：TipTap 編輯區 */}
                    <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                            1. 視覺化編輯 (前端明文)
                        </h2>
                        <TipTapEditor initialContent={initialData} onChange={setMarkdown} />
                    </div>

                    {/* 第 2 欄：AES 加密後的密文 (實際存入資料庫的內容) */}
                    <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-amber-500 mb-2">
                            2. AES 加密密文 (落盤與伺服器唯一所見)
                        </h2>
                        <div className="border border-amber-300/40 dark:border-amber-700/40 rounded-lg bg-gray-950 p-4 h-[450px] overflow-auto">
                            <pre className="text-xs font-mono text-amber-400 break-all whitespace-pre-wrap">
                                {encryptedData}
                            </pre>
                        </div>
                    </div>

                    {/* 第 3 欄：從密文解密出來的還原內容 */}
                    <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-500 mb-2">
                            3. 本機即時解密驗證 (還原純文字)
                        </h2>
                        <div className="border border-emerald-300/40 dark:border-emerald-700/40 rounded-lg bg-gray-950 p-4 h-[450px] overflow-auto">
                            <pre className="text-xs font-mono text-emerald-400 whitespace-pre-wrap">
                                {decryptedData}
                            </pre>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
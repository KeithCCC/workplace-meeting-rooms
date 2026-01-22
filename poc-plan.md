ほな、「委任（Delegated）で各ユーザーがログインして空き会議室を見る」前提で、**Codexにそのまま渡せる計画書**を作りますえ 🗂️
（実装の詳細はCodexが走りやすいように、工程・成果物・受入条件・リスクを明記します）

---

# 会議室空き状況ビューア（Delegated / React）実装計画書 for Codex

## 1. 目的 / スコープ

### 目的

* FMI内部ITスコープで、Microsoft 365（Exchange/Outlook）上の会議室リソースの**空き状況を閲覧**できるReactアプリを提供する。

### スコープ（MVP）

* ① 会議室一覧の表示（拠点/フロア/収容人数/設備は取得可能な範囲で）
* ② 指定時間帯の空き状況表示（デフォルト：**現在時刻〜60分**）
* ③ Outlook/Teamsの予約画面へ遷移する導線（リンク）

### スコープ外（初期はやらない）

* アプリ内での予約作成・変更・キャンセル
* 代理予約、定期会議の最適化、混雑予測
* 未予約利用（勝手利用）検知
* 外部公開

---

## 2. 前提・制約（Delegated 認証）

* 認証方式：**Microsoft Entra ID（Azure AD） / MSAL**
* 権限：**Delegated**（ユーザー本人がサインインし、ユーザー権限でGraphを呼ぶ）
* 会議室の閲覧権限は、テナント設定・会議室メールボックス設定・ユーザー権限に依存する
  → 実装側は**権限不足・404・403を前提にエラーハンドリング**する

---

## 3. 全体アーキテクチャ

### 推奨（安全）構成：React + BFF（薄いAPI）

* **Frontend（React + Vite）**

  * MSALでログイン・トークン取得
  * BFFへAPI呼び出し（Authorization: Bearer <access_token>）
* **BFF（Node/Express or Azure Functions）**

  * 受け取ったユーザートークンを検証（最低限）
  * Microsoft Graphを呼び出し
  * フロントに必要な形へ整形して返す
* **Microsoft Graph**

  * 会議室一覧、空き状況（Free/Busy）取得

> 注：フロント直叩きでもできるが、監査・制御・将来拡張を考えるとBFFが堅い。

---

## 4. 実装方針（API）

### 4.1 エンドポイント設計（BFF）

* `GET /api/health`

  * 200 OK を返す
* `GET /api/rooms`

  * 会議室一覧を返す（最低限：id, displayName, email）
* `POST /api/availability`

  * body: `{ start: ISO8601, end: ISO8601, roomEmails: string[] }`
  * return: 各会議室ごとの busy/free をまとめた配列（フロント表示用に整形）

### 4.2 データモデル（フロント向け）

* Room:

  * `id: string`
  * `name: string`
  * `email: string`
  * `location?: string`
  * `capacity?: number`
  * `features?: string[]`
* Availability:

  * `roomEmail: string`
  * `start: string`
  * `end: string`
  * `status: "free" | "busy" | "unknown"`
  * `nextBusyStart?: string`
  * `nextBusyEnd?: string`

---

## 5. UI（React）要件

### 画面構成

* `/` ログイン状態により分岐

  * 未ログイン：サインインボタン
  * ログイン済：会議室検索画面へ
* `/rooms`

  * フィルタ（拠点/フロア/人数/設備 ※取れない場合は非表示）
  * 時間帯（デフォルト：now〜60min、変更可）
  * 会議室リスト（空いてる順、次の予定までの残り時間表示）
  * 「Outlookで予約」リンク

### UIの受入条件

* ログインなしでGraph呼び出しをしない
* Graph呼び出し失敗時に、ユーザーへ理由をわかる形で表示（403/404/429/5xx）
* ローディング・再試行導線あり

---

## 6. セキュリティ / 運用要件

* トークンはフロントでMSALが管理（localStorageではなく推奨設定を優先）
* BFFは受け取ったBearer tokenの形式チェック＋（可能なら）署名検証 or Graphへのパススルー最小化
* ログは機微情報を出さない

  * 出してよい：リクエストID、HTTPステータス、処理時間、対象件数
  * 出さない：アクセストークン本体、会議タイトル、参加者、本文
* アクセス制御（任意）

  * Entra IDの特定グループ所属者のみ利用可能（フロントでガード + BFFでも確認）

---

## 7. 開発手順（Codex実行タスク分割）

以下を**順番通り**に実装すること。

### Phase 0：雛形作成（成果物：リポジトリ構造）

* `frontend/` React+Vite+TypeScript
* `bff/` Node(Express) もしくは Azure Functions（どちらか選択）
* ルートに `README.md`（起動方法、環境変数、前提）

### Phase 1：Frontend 認証（MSAL）

**タスク**

1. MSAL設定（tenant, clientId, redirectUri）
2. Login/Logout ボタン
3. `acquireTokenSilent` → fallbackで `acquireTokenPopup`
4. ログイン状態管理（Context）

**受入条件**

* サインインでアカウント表示
* トークン取得が成功し、BFF呼び出しにAuthorizationヘッダを付与できる

### Phase 2：BFF 基盤 + Graph接続

**タスク**

1. `/api/health` 実装
2. `/api/rooms` 実装（Graphから会議室を取得）
3. `/api/availability` 実装（Graphからスケジュールを取得）
4. エラーハンドリング（403/404/429/5xx）

**受入条件**

* Postman/フロントからBFFを叩いてJSONが返る
* 403時は「権限不足」と分かるレスポンスにする（status code維持）

### Phase 3：React 画面（会議室一覧＋空き）

**タスク**

1. `rooms`取得して表示
2. 時間帯UI（now〜60min default）
3. availability取得して一覧にマージ
4. 「空いてる順」ソート
5. 「Outlookで予約」リンク生成（会議室メールを宛先に入れる or 予約URL）

**受入条件**

* ログイン→会議室一覧→空きが表示される
* 最低1拠点/1フロア分で動作する

### Phase 4：品質（最小）

* ローディング表示
* 429時の案内（しばらく待って再試行）
* 簡易キャッシュ（同一条件は30秒キャッシュ：BFF側推奨）

---

## 8. 環境変数（例）

### Frontend（.env）

* `VITE_AAD_CLIENT_ID=...`
* `VITE_AAD_TENANT_ID=...`
* `VITE_API_BASE_URL=http://localhost:7071` or `http://localhost:3001`

### BFF（.env）

* `PORT=3001`
* `CORS_ORIGIN=http://localhost:5173`
* （必要なら）`LOG_LEVEL=info`

---

## 9. リポジトリ構成案（例）

```
/frontend
  /src
    /auth
    /api
    /components
    /pages
    /types
  vite.config.ts
/bff
  src/index.ts
  src/graph/client.ts
  src/routes/rooms.ts
  src/routes/availability.ts
  src/middleware/auth.ts
README.md
```

---

## 10. 主要リスクと対処（実装に織り込む）

* **会議室一覧の取得経路がテナントに依存**

  * 対処：BFFで「取得できた会議室だけ表示」＋管理側向けにログ出し
* **権限不足（403）**

  * 対処：UIで明示（例：M365管理者に権限確認依頼）
* **Graphのレート制限（429）**

  * 対処：BFFでリトライ（指数バックオフ） or 短期キャッシュ
* **“空いてるのに人がいる”文化問題**

  * 対処：初期は注意書き（予約が実態を保証しない可能性）をUIに軽く出す

---

## 11. Done 定義（MVP完了条件）

* ユーザーがEntra IDでログインできる
* 会議室一覧が取得できる（最低でもメールと名前）
* now〜60分の空き状況が表示される
* Outlook予約導線が動く
* 403/429/5xxに対するUI表示がある
* READMEに起動手順がある（ローカルで再現可能）

---

## 12. Codexへの実行指示（そのまま貼る用）

* この計画書のPhase 0→4の順に実装すること
* まずローカル実行（frontend:5173、bff:3001 or 7071）を成立させること
* 実装後、READMEに「セットアップ手順」「環境変数」「想定権限不足時の症状」を追記すること
* すべてTypeScriptで統一（BFFもTS推奨）
* 例外・エラーを握りつぶさず、HTTPステータスとユーザー向けメッセージを返すこと

---

これでCodexに投げたら、迷子にならず段取り通りに生成しやすい設計になってますえ。ゆかり（ロロ）🖤

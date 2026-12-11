# 湯めぐり - 温泉予約サイト

Googleアカウントでログインし、温泉の予約リクエストを送信できる静的Webサイトです。データはFirebase AuthenticationとCloud Firestoreに保存します。GitHub Pagesでの公開を想定しています。

> **重要：** 初期状態の施設名・料金・施設情報は動作確認用の架空サンプルです。現在の実装は「予約リクエスト受付」方式で、空き枠のリアルタイム管理・決済・自動メール通知はありません。実際の温泉施設の営業に使う前に、施設情報・予約可能枠・個人情報の取り扱い・運用フローを整備してください。

## ファイル構成

- `index.html` : サイト本体
- `styles.css` : デザイン・レスポンシブ表示
- `app.js` : Googleログイン、予約、マイページ、管理画面
- `firebase-config.js` : Firebase Webアプリ設定と管理者UID
- `firestore.rules` : Firestoreのアクセス制御
- `firebase.json` : Firebase CLI用ルール設定

## 1. Firebaseプロジェクトを作る

1. [Firebase Console](https://console.firebase.google.com/) でプロジェクトを作成します。
2. プロジェクトの「アプリを追加」からWebアプリを登録します。
3. 表示されたWebアプリ設定を `firebase-config.js` にコピーします。`YOUR_API_KEY` などの仮文字列を実際の値に置き換えてください。
4. Firebase Consoleの「Authentication」→「Sign-in method（ログイン方法）」で **Google** を有効にします。
5. 「Firestore Database」からデータベースを作成します。リージョンは利用者に近い場所を選んでください。

## 2. 管理者アカウントを設定する

1. いったん `firebase-config.js` の管理者UIDを仮のままにして、サイトをローカルまたはGitHub Pagesで開きます。
2. 管理者にしたいGoogleアカウントでログインします。
3. Firebase Consoleの「Authentication」→「ユーザー」から、そのアカウントの **UID** をコピーします。
4. `firebase-config.js` の `ADMIN_UID` をそのUIDに変更します。
5. `firestore.rules` の `REPLACE_WITH_ADMIN_UID` も同じUIDに置き換えます。
6. 更新した `firebase-config.js` と `firestore.rules` を公開・反映します。

管理画面は `https://あなたのユーザー名.github.io/リポジトリ名/#admin` で開けます。URLの `#admin` を知っているだけではアクセスできません。管理者UIDが一致しないアカウントは拒否され、Firestore側のルールでも予約・アカウント一覧の読み取りを制限します。

## 3. Firestoreセキュリティルールを反映する

Firebase Consoleの「Firestore Database」→「ルール」を開き、`firestore.rules` の内容を貼り付けて公開してください。

Firebase CLIを使う場合は、Firebase CLIで対象プロジェクトを選択したうえで、プロジェクトフォルダから次を実行できます。

```bash
firebase deploy --only firestore:rules
```

**テスト用の「全員に読み書きを許可する」ルールは使わないでください。** このプロジェクトのルールは、ユーザーが自分のプロフィールと予約だけを扱えるようにし、管理者だけが全件を閲覧できるようにしています。

## 4. GitHub Pagesで公開する

1. GitHubで新しいリポジトリを作成します。
2. このフォルダ内のファイルをリポジトリの直下にアップロードします（`index.html` が直下にある状態）。
3. GitHubリポジトリの「Settings」→「Pages」を開きます。
4. 「Build and deployment」のSourceを **Deploy from a branch** にします。
5. Branchを `main`、Folderを `/(root)` にして保存します。
6. 公開されたURLを開きます。

## 5. FirebaseにGitHub Pagesのドメインを登録する

Firebase Consoleの「Authentication」→「Settings」→「Authorized domains（承認済みドメイン）」に、GitHub Pagesのホスト名を追加します。

例：`myname.github.io`（`https://` やリポジトリ名のパスは付けません）

Googleログインで `auth/unauthorized-domain` が出る場合は、この登録を確認してください。

## 6. 管理画面

- `/#admin` : 管理画面
- 「予約一覧」：すべての予約リクエストを確認し、「受付済み／予約確定／キャンセル」を切り替え
- 「アカウント一覧」：ログインしたことがあるユーザーのプロフィール情報を確認

アカウント一覧はFirebase Authenticationの全ユーザー管理画面そのものではなく、このサイトにログインしたユーザーのFirestoreプロフィール一覧です。

## データの保存先

- `users/{uid}` : 表示名、メールアドレス、プロフィール画像URL、登録日時、最終ログイン日時
- `bookings/{bookingId}` : 利用者UID、施設、利用日、時間、人数、メモ、予約ステータス

## 注意事項

- Firebase Web設定はブラウザから見える公開設定です。秘密鍵・サービスアカウントJSON・秘密のAPIトークンは絶対にアップロードしないでください。
- 公開サイトではプライバシーポリシー、問い合わせ先、キャンセル規約を必ず用意してください。
- 現在の予約フォームは1〜8名、当日から90日先まで、10:00／12:00／14:00／16:00の希望時間を受け付けます。空き状況を自動判定する機能はまだありません。
- 施設データは `app.js` の `ONSEN` 配列を編集してください。施設を追加する場合は `firestore.rules` の `onsenId` 許可リストにも同じIDを追加します。

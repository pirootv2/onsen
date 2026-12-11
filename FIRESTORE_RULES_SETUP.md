# Firestoreルールの再設定（権限エラーの修正）

このサイトのエラー `FirebaseError: Missing or insufficient permissions` は、ログイン認証とは別に、Firestoreのセキュリティルールが読み書きを拒否している状態です。

## 必ず同じFirebaseプロジェクトを選択

1. `firebase-config.js` の `projectId` を確認します。
2. Firebase Consoleで、その `projectId` と一致するプロジェクトを開きます。
3. そのプロジェクトの Firestore Database → ルール を開きます。
4. このフォルダ内の `firestore.rules` 全文を貼り付けます。
5. `REPLACE_WITH_ADMIN_UID` を `firebase-config.js` の `ADMIN_UID` と完全に同じUIDに置き換えます。
6. **公開**を押します。

`REPLACE_WITH_ADMIN_UID` を残したままだと管理者一覧を取得できません。ただし、本人のプロフィール・本人の予約の読み書きは、UID一致のルールで許可されます。

## 反映後の確認

1. サイトを再読み込みします。
2. Googleログインします。
3. F12 → Consoleを開き、`Missing or insufficient permissions` が消えたか確認します。
4. 予約一覧が「まだ予約はありません」と表示されれば、本人の予約読み込みは成功しています。
5. `/#admin` は管理者UIDを両方に設定した場合のみ利用できます。

## まだ permission-denied が出る場合

- `firebase-config.js` の `projectId` と、Firebase Consoleでルールを公開したプロジェクトが一致しているか確認します。
- Firestore Database → ルールで、貼り付けた内容が実際に **公開済み** か確認します。
- Firestoreのデータベース選択が `(default)` であることを確認します。`getFirestore(app)` はデフォルトデータベースを利用します。
- ルール反映後にページを再読み込みし、必要なら一度ログアウトしてログインし直します。

## セキュリティ

このルールはテスト用の全公開ルールではありません。利用者は自分のプロフィールと自分の予約だけを扱えます。管理者UIDに一致するアカウントだけが全予約・全プロフィールを一覧表示できます。

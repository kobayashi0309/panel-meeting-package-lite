# 注意書き（必ずお読みください）

- **動作保証なし・自己責任**：本パッケージは、売り手が実際に運用している仕組みの骨格と手順書をまとめたものです。買い手の環境でそのまま動作することは保証しません。導入・運用の結果について、売り手は責任を負いません
- **中級者以上向け**：SSH、ブラウザの開発者向け機能（CDP）、スクリプトの実行と編集ができることを前提としています。初心者向けのサポートは含まれていません
- **資格情報は買い手自身のものを使うこと**：各 Web AI サービスのアカウント、Discord Bot トークン、SSH 鍵などは、すべて買い手自身のものを用意してください。本パッケージに売り手の資格情報・実値は含まれていません
- **各サービスの規約は買い手の責任で確認すること**：対象サービスの利用規約・自動化に関する方針はサービスごとに異なり、変わることもあります
- **セレクタは陳腐化します**：Web サービスの画面構成は変わるため、セレクタは定期的な保守が前提です（保守の手順は同梱のガイドにあります）
- **更新方針**：同メジャーバージョン内の修正・小改善は価格に込みで、`patches/` 経由で配布します。ただし更新を受けられる期間は入手日から1年間で、期間内は同梱の更新スクリプト（`update.sh`）からボタン1つで適用できます。期限を過ぎると新しいパッチは適用できません（キット自体は今の版のまま使い続けられます）。追加要素を含む大きな更新はメジャーバージョンとして別売りになります（既存の購入者には割引あり）。詳細は更新ガイド（`UPDATE-GUIDE.md`）を見てください

---

# Notice (please read first)

- **No Warranty / Own Risk**: This package is a compilation of the skeleton and procedures of the system actually operated by the seller. There is no guarantee that it will work out of the box in the buyer's environment. The seller assumes no responsibility for the results of installation and operation.
- **For Intermediate Users and Above**: It assumes that the user is capable of using SSH, browser developer tools (CDP), and executing/editing scripts. Beginner support is not included.
- **Buyers Use Their Own Credentials**: Accounts for each Web AI service, Discord Bot tokens, SSH keys, etc., must all be prepared by the buyer. This package does not contain any seller credentials or actual values.
- **Buyers Must Check Each Service's Terms Themselves**: The terms of service and automation policies for target services vary by service and are subject to change.
- **Selectors Become Outdated and Need Maintenance**: Because the screen layouts of web services change, selectors require periodic maintenance (maintenance procedures are in the included guide).
- **Update Policy**: Minor fixes and small improvements within the same major version are included in the price and distributed via `patches/`. However, the period during which updates can be received is 1 year from the date of acquisition, during which they can be applied with a single click using the bundled update script (`update.sh`). Once the period expires, new patches cannot be applied (the kit itself can continue to be used at its current version). Major updates containing additional features will be sold separately as a new major version (with a discount for existing buyers). See the update guide (`UPDATE-GUIDE.md`) for details.

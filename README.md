# 아이에스메이드 현장 입력 (안드로이드)

로그인 없이 쓰는 현장 입력 앱입니다. 화면은 앱 안에 들어 있고, 기록은 구글 시트 'is 현장 입력 장부'에 저장됩니다.

- 저장은 `apps-script/Code.gs`를 구글 Apps Script 웹 앱으로 배포한 주소로 합니다.
- 그 주소를 `script-url.txt`에 넣고 main에 올리면 GitHub Actions가 APK를 만들어 Releases에 올립니다.
- 앱 설정 탭 맨 아래 '저장 주소'에서 주소를 바꿀 수도 있습니다.

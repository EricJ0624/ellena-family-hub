/** 이용약관·개인정보 처리방침 본문 (ko / en) */

export const LEGAL_LAST_UPDATED = '2026-12-12';

export const TERMS_TITLE = { ko: '이용약관', en: 'Terms of Service' } as const;
export const PRIVACY_TITLE = { ko: '개인정보 처리방침', en: 'Privacy Policy' } as const;

export const TERMS_BODY = {
  ko: `제1조 (목적)
본 약관은 Hearth: Family(이하 "서비스")의 이용 조건과 절차를 정합니다.

제2조 (서비스)
서비스는 가족·그룹 단위의 일정, 앨범, 채팅, 위치 공유, 여행·장소 기록 등 협업 기능을 제공합니다.
서비스의 일부 기능에는 Google Maps Platform 기반의 지도·장소 검색·지도 이미지 등 Google Maps 기능 및 콘텐츠가 포함됩니다.

제3조 (회원 가입)
1. 이용자는 정확한 정보로 가입해야 합니다.
2. 가입 시 표시 언어·거주 국가를 선택합니다. 이는 서비스 제공·운영 통계에 사용됩니다.
3. 이메일 인증 등 본 서비스가 정한 절차를 따라야 합니다.
4. 운영자는 서비스 운영상 필요에 따라 신규 회원 가입을 일시 중단하거나, 가입 인원을 제한할 수 있습니다.

제4조 (이용자 의무)
이용자는 타인의 권리를 침해하거나 불법·유해 콘텐츠를 게시해서는 안 됩니다.

제5조 (Google Maps 기능 및 콘텐츠)
1. 서비스에는 Google Maps 기능 및 콘텐츠가 포함됩니다.
2. Google Maps 기능 및 콘텐츠의 이용에는 다음 문서의 당시 유효한 버전이 적용됩니다.
   - Google Maps/Google Earth 추가 서비스 약관(End User Additional Terms of Service): https://maps.google.com/help/terms_maps/
   - Google 개인정보처리방침: https://policies.google.com/privacy
3. 이용자는 위 약관에서 금지하는 행위(예: Google Maps 콘텐츠의 무단 복제·대량 수집·재판매, Google Maps를 대체하는 지도·장소 데이터셋 구축, Google이 제공하지 않는 방식으로의 실시간 내비게이션·자율주행 제어 연계 등)를 하여서는 안 됩니다.
4. 지도·교통·경로·장소 정보 등은 실제 상황과 다를 수 있습니다. 이용자는 스스로 판단하여 이용하며, 서비스는 해당 정보의 정확성·완전성·최신성을 보장하지 않습니다.
5. 이용자가 위 Google Maps 관련 약관을 위반하는 경우, 운영자는 해당 이용자의 Google Maps 관련 기능 이용을 제한·중단할 수 있습니다.

제6조 (서비스 변경·중단)
운영상 필요 시 서비스의 전부 또는 일부를 변경·중단할 수 있습니다.

제7조 (면책)
천재지변, 통신 장애 등 불가항력으로 인한 손해에 대해 법령이 허용하는 범위에서 책임을 제한할 수 있습니다.
제3자(Google 등)가 제공하는 지도·장소 정보의 오류·지연·중단으로 인한 손해에 대해서도, 법령이 허용하는 범위에서 책임을 제한할 수 있습니다.

제8조 (문의)
서비스 관련 문의는 앱 내 고객 지원·문의 기능을 이용해 주세요.`,
  en: `Article 1 (Purpose)
These Terms govern your use of Hearth: Family (the "Service").

Article 2 (Service)
The Service provides family/group collaboration features such as calendar, albums, chat, location sharing, and travel/place records.
Some features of the Service include Google Maps features and content provided through Google Maps Platform (including maps, place search, and map images).

Article 3 (Registration)
1. You must register with accurate information.
2. At sign-up you choose a display language and country of residence for service delivery and aggregated statistics.
3. You must complete verification steps required by the Service.
4. The operator may temporarily pause new registrations or limit the number of accounts when reasonably necessary for operating the Service.

Article 4 (User obligations)
You must not infringe others' rights or post illegal or harmful content.

Article 5 (Google Maps features and content)
1. The Service includes Google Maps features and content.
2. Use of Google Maps features and content is subject to the then-current versions of:
   - Google Maps/Google Earth Additional Terms of Service (End User Additional Terms of Service): https://maps.google.com/help/terms_maps/
   - Google Privacy Policy: https://policies.google.com/privacy
3. You must not engage in conduct prohibited by those terms (including unauthorized copying, mass downloading, or resale of Google Maps content; creating a mapping or place dataset that substitutes for Google Maps; or using Google Maps for real-time navigation or autonomous vehicle control except through a Google-provided feature).
4. Map data, traffic, directions, place information, and related content may differ from actual conditions. You use them at your own judgment and risk. The Service does not guarantee accuracy, completeness, or currency of such information.
5. If you fail to comply with the applicable Google Maps terms, the operator may suspend or terminate your use of Google Maps features and content in the Service.

Article 6 (Changes and suspension)
We may modify or suspend all or part of the Service when reasonably necessary.

Article 7 (Limitation of liability)
To the extent permitted by law, we limit liability for failures due to force majeure or network issues.
To the extent permitted by law, we also limit liability for errors, delays, or interruptions in map or place information provided by third parties (including Google).

Article 8 (Contact)
Use in-app support or inquiry features for questions about the Service.`,
} as const;

export const PRIVACY_BODY = {
  ko: `1. 수집 항목
- 필수: 이메일, 비밀번호(암호화 저장), 닉네임, 표시 언어(preferred_language), 거주 국가(country_code)
- 선택·서비스 이용 과정: 프로필 이미지, 가족 역할, 그룹 활동 데이터(일정, 사진, 채팅 등)
- 위치·지도 관련(해당 기능 이용 시): 기기 위치 좌표, 공유 위치, 장소명·주소·place_id 등 이용자가 선택·저장한 장소 정보

2. 수집 목적
- 회원 식별·인증, 서비스 제공·개인화(표시 언어·지역 맞춤)
- 가족 위치 공유, 지도 표시, 장소 검색·기록, 여행·공유 기능 제공
- 고객 지원, 보안·부정 이용 방지
- 익명화·집계된 운영 통계(언어·국가 분포 등)

3. 보관 기간
- 회원 탈퇴 시 관련 법령 및 내부 정책에 따라 지체 없이 파기하거나 분리 보관합니다.
- 위치·장소 정보는 해당 기능 제공·이용자 삭제 요청·보관 정책에 따라 처리합니다.

4. 이용자 권리
- 대시보드 「내 계정」에서 표시 언어·거주 국가를 변경할 수 있습니다.
- 위치 공유는 이용자가 기능을 켜거나 끄는 방식으로 제어할 수 있습니다(기기·브라우저 권한 설정도 함께 확인하세요).
- 열람·정정·삭제·처리 정지 요청은 문의 기능으로 요청할 수 있습니다.

5. 제3자 제공
- 법령에 따른 경우를 제외하고, 동의 없이 개인정보를 제3자에게 제공하지 않습니다.
- 다만 지도·장소 기능을 사용할 때, 해당 기능 제공에 필요한 범위의 요청 정보(예: API 호출에 따른 위치·검색·지도 표시 관련 데이터)가 Google(Google Maps Platform)에 전송될 수 있습니다. 이 경우 Google의 처리에는 Google 개인정보처리방침(https://policies.google.com/privacy)이 적용됩니다.

6. 처리 위탁
- 인프라(호스팅·DB 등) 제공을 위해 클라우드 사업자에 처리를 위탁할 수 있으며, 계약을 통해 안전하게 관리합니다.
- 지도·장소 기능 제공을 위해 Google Maps Platform을 이용할 수 있습니다.

7. 운영자(시스템 관리자) 접근
- 일상적인 그룹 내 멤버↔그룹 관리자 문의·답변은 해당 그룹 관리자만 처리합니다.
- 시스템 관리자는 멤버 문의 내용을 상시·전역으로 열람하지 않습니다.
- 다만 다음 목적에 한해, 접근 사유를 기록하고 감사 로그를 남긴 뒤 단건으로만 조회하거나 삭제할 수 있습니다.
  · 신고·분쟁 처리, 법령에 따른 수사·행정 협조
  · 그룹 관리자 부재·미사용 등으로 문의 관리가 되지 않는 등 서비스 운영상 특별한 필요
- 집계된 통계(건수 등)는 개인 대화 내용 없이 운영 목적으로 활용될 수 있습니다.

8. 문의
- 개인정보 관련 문의는 앱 내 문의·지원 채널을 이용해 주세요.`,
  en: `1. Data we collect
- Required: email, password (stored encrypted), nickname, display language (preferred_language), country of residence (country_code)
- Optional / during use: profile image, family role, group activity data (calendar, photos, chat, etc.)
- Location and maps (when you use those features): device location coordinates, shared locations, and place information you select or save (such as place name, address, and place_id)

2. Purposes
- Account identification and authentication; personalized service (language and region)
- Family location sharing, map display, place search/records, and travel/sharing features
- Customer support; security and abuse prevention
- Aggregated operational statistics (e.g. language and country distribution)

3. Retention
- Upon account deletion, we delete or segregate data without undue delay per applicable law and internal policy.
- Location and place data are processed according to feature needs, your deletion requests, and retention policy.

4. Your rights
- Change display language and country in Dashboard → My Account.
- You can control location sharing by enabling or disabling the feature (also check device/browser permission settings).
- Request access, correction, deletion, or restriction via in-app inquiry/support.

5. Sharing with third parties
- We do not share personal data with third parties without consent, except where required by law.
- When you use map or place features, request data needed to provide those features (such as location, search, or map-display related data sent via API calls) may be transmitted to Google (Google Maps Platform). Google's processing is subject to the Google Privacy Policy: https://policies.google.com/privacy

6. Processors
- We may engage cloud providers for hosting/DB under contracts that require appropriate safeguards.
- We may use Google Maps Platform to provide map and place features.

7. Operator (system administrator) access
- Day-to-day member↔group-admin inquiries and replies are handled only by the relevant group administrators.
- System administrators do not browse member-inquiry contents on a standing, global basis.
- Exceptionally, they may look up or delete a single inquiry only for purposes such as:
  · handling reports/disputes or lawful requests from authorities;
  · operational necessity when group admins are absent or inactive and inquiries cannot be managed;
  and only after recording a reason and writing an audit log.
- Aggregated counts (without message contents) may be used for operations.

8. Contact
- For privacy questions, use in-app inquiry/support channels.`,
} as const;

export function pickLegalLocale(lang: string): 'ko' | 'en' {
  return lang === 'ko' ? 'ko' : 'en';
}

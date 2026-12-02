"use client";

import { useState } from "react";
import { ProfileEditorShell } from "@/app/my/profiles/ProfileEditorShell";
import editorStyles from "@/app/my/profiles/ProfileEditorContent.module.css";
import styles from "./preview.module.css";

const workplaces = ["첫 번째 근무지", "두 번째 근무지", "세 번째 근무지"];

export function ExperienceVisibilityPreview() {
  const [showTotal, setShowTotal] = useState(false);
  const [headline, setHeadline] = useState(
    "손으로 쌓은 경험을 건강한 움직임으로 이어갑니다",
  );
  const [region, setRegion] = useState("서울");
  const totalYears = 4; // Fictional preview value; no private records are loaded or saved.

  return (
    <main className={`${styles.page} ${editorStyles.root}`}>
      <header className={styles.header}>
        <p>프로필 기본정보 · 미리보기</p>
        <span>
          예시로 확인하는 화면입니다. 실제 프로필에 저장되지 않습니다.
        </span>
      </header>
      <ProfileEditorShell
        step={0}
        onStepChange={() => {}}
        saveStatus="idle"
        pending={false}
        onRetry={() => {}}
        identity={
          <div data-editor-identity>
            <img
              src="/api/profile-photo/46475cf3-ce0c-40e0-9951-2de961929902/653635b2-d428-4325-8f4a-ca77e63d4e0b.jpg"
              alt="김준석 프로필 사진"
              width={112}
              height={112}
            />
            <h2>김준석</h2>
            <p data-editor-role>물리치료사</p>
            <p data-editor-headline>{headline}</p>
            <dl
              className={styles.facts}
              aria-label="방문자에게 보이는 프로필 요약"
            >
              <dt>지역</dt>
              <dd>{region}</dd>
              {showTotal && (
                <>
                  <dt>경력</dt>
                  <dd aria-live="polite">{totalYears}년</dd>
                </>
              )}
              <dt>인증 경력</dt>
              <dd>12건</dd>
            </dl>
            <div data-editor-specialties>
              <span>자세·움직임 개선</span>
              <span>부상 후 리커버리</span>
            </div>
          </div>
        }
      >
        <section
          data-editor-step="basic"
          id="profile-basics"
          className={styles.form}
          aria-labelledby="experience-preview-title"
        >
          <h1 id="experience-preview-title">기본정보</h1>
          <div className={styles.field}>
            <label htmlFor="experience-preview-headline">한 줄 소개</label>
            <input
              id="experience-preview-headline"
              value={headline}
              maxLength={100}
              onChange={(event) => setHeadline(event.target.value)}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="experience-preview-region">주요 활동 지역</label>
            <select
              id="experience-preview-region"
              value={region}
              onChange={(event) => setRegion(event.target.value)}
            >
              <option>서울</option>
              <option>경기</option>
              <option>인천</option>
            </select>
          </div>
          <section
            className={styles.visibility}
            aria-labelledby="experience-visibility-title"
          >
            <div className={styles.sectionHeading}>
              <h2 id="experience-visibility-title">경력 공개</h2>
              <span>
                합산 경력 <strong>{totalYears}년</strong>
              </span>
            </div>
            <label className={styles.checkbox}>
              <input
                type="checkbox"
                checked={showTotal}
                onChange={(event) => setShowTotal(event.target.checked)}
              />
              <span>총 경력 공개</span>
            </label>
            <p className={styles.feedback} role="status">
              {showTotal
                ? `프로필 카드에 ‘경력 ${totalYears}년’이 표시됩니다.`
                : "프로필 카드에서 총 경력을 숨깁니다."}
            </p>
          </section>
          <section
            className={styles.history}
            aria-labelledby="experience-history-title"
          >
            <div className={styles.sectionHeading}>
              <h2 id="experience-history-title">개별 경력 표시 예시</h2>
              <span>3건</span>
            </div>
            <ul>
              {workplaces.map((workplace) => (
                <li key={workplace}>
                  <span>{workplace}</span>
                  <span>기간 비공개</span>
                </li>
              ))}
            </ul>
            <p className={styles.help}>
              총 경력을 공개해도 개별 기간의 공개 설정은 유지됩니다.
            </p>
          </section>
        </section>
      </ProfileEditorShell>
    </main>
  );
}

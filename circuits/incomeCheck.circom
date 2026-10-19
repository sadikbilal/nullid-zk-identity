pragma circom 2.0.0;

include "circomlib/circuits/comparators.circom";

// SGK gelir kanıtı: income <= maxIncome ⇒ eligible = 1
// Sosyal yardım step 3'te kullanılır (residency + age + income).
template IncomeCheck() {
    // Gizli girdi (kullanıcıdan, dışarıya sızmaz)
    signal input income;        // aylık net gelir (TL, tamsayı)

    // Genel girdi (doğrulayıcı tarafından belirlenir)
    signal input maxIncome;     // eşik (örn. asgari ücret TL)

    // Genel çıktı (sadece evet/hayır)
    signal output isEligible;

    // 24 bit ⇒ 16,777,215 TL'ye kadar gelir taşıyabilir; asgari ücret eşikleri için yeterli.
    component lte = LessEqThan(24);
    lte.in[0] <== income;
    lte.in[1] <== maxIncome;

    isEligible <== lte.out;
}

component main {public [maxIncome]} = IncomeCheck();

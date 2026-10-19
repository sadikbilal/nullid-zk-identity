pragma circom 2.0.0;

include "circomlib/circuits/comparators.circom";

template AgeCheck() {
    // Gizli girdiler (kullanıcıdan, dışarıya sızmaz)
    signal input birthYear;
    signal input birthMonth;
    signal input birthDay;

    // Genel girdiler (doğrulayıcı tarafından belirlenir)
    signal input currentYear;
    signal input currentMonth;
    signal input currentDay;
    signal input minAge;  // genellikle 18

    // Genel çıktı (sadece evet/hayır)
    signal output isAdult;

    // Yaş hesabı: (currentYear - birthYear) >= minAge
    // Basitleştirilmiş versiyon — yıl bazlı kontrol
    signal age;
    age <== currentYear - birthYear;

    component gte = GreaterEqThan(8);
    gte.in[0] <== age;
    gte.in[1] <== minAge;

    isAdult <== gte.out;
}

component main {public [currentYear, currentMonth, currentDay, minAge]} = AgeCheck();

  pragma circom 2.0.0;
                                                                                                                             
  include "circomlib/circuits/comparators.circom";                                                                           
   
  template CitizenCheck() {                                                                                                  
      signal input countryCode;
      signal input requiredCountry;
      signal output isCitizen;                                                                                               
   
      signal diff;                                                                                                           
      diff <== countryCode - requiredCountry;
                                                                                                                             
      component isz = IsZero();
      isz.in <== diff;                                                                                                       
                  
      isCitizen <== isz.out;
  }

  component main {public [requiredCountry]} = CitizenCheck();
  pragma circom 2.0.0;

  include "circomlib/circuits/poseidon.circom";                                                                              
  include "circomlib/circuits/mux1.circom";
  include "circomlib/circuits/comparators.circom";                                                                           
                  
  template MerklePathStep() {                                                                                                
      signal input current;
      signal input sibling;                                                                                                  
      signal input direction;
      signal output next;

      direction * (1 - direction) === 0;                                                                                     
   
      component mux_left  = Mux1();                                                                                          
      component mux_right = Mux1();
                                                                                                                             
      mux_left.c[0]  <== sibling;
      mux_left.c[1]  <== current;
      mux_left.s     <== direction;                                                                                          
   
      mux_right.c[0] <== current;                                                                                            
      mux_right.c[1] <== sibling;
      mux_right.s    <== direction;                                                                                          
   
      component h = Poseidon(2);                                                                                             
      h.inputs[0] <== mux_left.out;
      h.inputs[1] <== mux_right.out;                                                                                         
   
      next <== h.out;                                                                                                        
  }               

  template MemberCheck(depth) {
      signal input leaf;
      signal input pathElements[depth];                                                                                      
      signal input pathIndices[depth];
      signal input merkleRoot;                                                                                               
      signal output isMember;

      component steps[depth];
      signal nodes[depth + 1];
      nodes[0] <== leaf;
                                                                                                                             
      for (var i = 0; i < depth; i++) {
          steps[i] = MerklePathStep();                                                                                       
          steps[i].current   <== nodes[i];
          steps[i].sibling   <== pathElements[i];
          steps[i].direction <== pathIndices[i];
          nodes[i + 1]       <== steps[i].next;                                                                              
      }
                                                                                                                             
      signal diff;
      diff <== nodes[depth] - merkleRoot;

      component isz = IsZero();                                                                                              
      isz.in <== diff;
                                                                                                                             
      isMember <== isz.out;
  }

  component main {public [merkleRoot]} = MemberCheck(16);
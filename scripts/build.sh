#!/bin/bash                                                                                                                
  set -e                                                                                                                     
                                                                                                                             
  CIRCUIT=$1
  CIRCUITS_DIR="circuits"                                                                                                    
  BUILD_DIR="build/$CIRCUIT"
  KEYS_DIR="keys/$CIRCUIT"                                                                                                   
   
  if [ "$CIRCUIT" = "memberCheck" ]; then                                                                                    
    PTAU="pot14_final.ptau"
  else                                                                                                                       
    PTAU="pot12_final.ptau"
  fi                                                                                                                         
                  
  mkdir -p "$BUILD_DIR" "$KEYS_DIR"

  echo "[1/5] Derleniyor: $CIRCUIT.circom"                                                                                   
  circom "$CIRCUITS_DIR/$CIRCUIT.circom" --r1cs --wasm --sym -l node_modules -o "$BUILD_DIR"
                                                                                                                             
  echo "[2/5] Powers of Tau kontrol ediliyor..."                                                                             
  if [ ! -f "$PTAU" ]; then                                                                                                  
    echo "  -> $PTAU bulunamadi, indiriliyor..."                                                                             
    curl -L "https://storage.googleapis.com/zkevm/ptau/powersOfTau28_hez_final_${PTAU:3:2}.ptau" -o "$PTAU"                  
  fi                                                                                                                         
                                                                                                                             
  echo "[3/5] zkey olusturuluyor..."                                                                                         
  snarkjs groth16 setup "$BUILD_DIR/$CIRCUIT.r1cs" "$PTAU" "$KEYS_DIR/${CIRCUIT}_0000.zkey"
                                                                                                                             
  echo "[4/5] Contribution..."
  ENTROPY=$(openssl rand -hex 32)                                                                                            
  snarkjs zkey beacon "$KEYS_DIR/${CIRCUIT}_0000.zkey" "$KEYS_DIR/${CIRCUIT}_final.zkey" "$ENTROPY" 10                       
                                                                                                                             
  echo "[5/5] Verification key + Solidity verifier..."                                                                       
  snarkjs zkey export verificationkey "$KEYS_DIR/${CIRCUIT}_final.zkey" "$KEYS_DIR/verification_key.json"                    
  snarkjs zkey export solidityverifier "$KEYS_DIR/${CIRCUIT}_final.zkey" "contracts/${CIRCUIT}Verifier.sol"                  
                                                                                                                             
  echo "Tamamlandi: $CIRCUIT"                                                                                                
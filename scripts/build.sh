#!/usr/bin/env bash
# Compile circuits, run the Groth16 setup and export the Solidity verifiers.
#
# Usage: scripts/build.sh [circuit ...]   (default: all circuits)
#
# This is a DEVELOPMENT setup. The beacon below is public, which makes the output
# reproducible but means anyone could forge proofs for these keys. A production
# deployment needs a phase 2 ceremony with several independent contributors.
set -euo pipefail
cd "$(dirname "$0")/.."

CIRCOM="${CIRCOM:-circom}"
SNARKJS="node node_modules/snarkjs/build/cli.cjs"
PTAU="pot14_final.ptau"
PTAU_URL="https://pse-trusted-setup-ppot.s3.eu-central-1.amazonaws.com/pot28_0080/ppot_0080_14.ptau"
PTAU_SHA256="3ca1149e9349b22b0ee0649399cfb787677129b7b1189d1899fc0d615d9583db"
BEACON="000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f"

if [ ! -f "$PTAU" ]; then
  echo "Downloading Powers of Tau (19 MB)"
  curl -fsSL --retry 3 "$PTAU_URL" -o "$PTAU.part"
  mv "$PTAU.part" "$PTAU"
fi
echo "$PTAU_SHA256  $PTAU" | sha256sum -c -

build() {
  local circuit=$1 build="build/$1" keys="keys/$1"
  mkdir -p "$build" "$keys"
  "$CIRCOM" "circuits/$circuit.circom" --prime bn128 --r1cs --wasm --sym -l node_modules -o "$build"
  $SNARKJS groth16 setup "$build/$circuit.r1cs" "$PTAU" "$keys/initial.zkey"
  $SNARKJS zkey beacon "$keys/initial.zkey" "$keys/${circuit}_final.zkey" "$BEACON" 10
  $SNARKJS zkey export verificationkey "$keys/${circuit}_final.zkey" "$keys/verification_key.json"
  $SNARKJS zkey export solidityverifier "$keys/${circuit}_final.zkey" "contracts/${circuit}Verifier.sol"

  # snarkjs names every verifier Groth16Verifier; give each one its own name.
  local name="${circuit^}Verifier"
  sed -i "s/contract Groth16Verifier/contract $name/" "contracts/${circuit}Verifier.sol"
  rm "$keys/initial.zkey"
  echo "Done: $circuit"
}

if [ $# -eq 0 ]; then
  set -- ageCheck citizenCheck incomeCheck memberCheck
fi
pids=()
for circuit in "$@"; do
  build "$circuit" > "build-$circuit.log" 2>&1 &
  pids+=($!)
done
failed=0
i=0
for circuit in "$@"; do
  if wait "${pids[$i]}"; then
    tail -n 1 "build-$circuit.log"
    rm "build-$circuit.log"
  else
    echo "Failed: $circuit"
    cat "build-$circuit.log"
    failed=1
  fi
  i=$((i + 1))
done
exit $failed

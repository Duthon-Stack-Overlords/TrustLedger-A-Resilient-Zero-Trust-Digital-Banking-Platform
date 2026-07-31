import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { fetchUserInfo } from "../lib/auth";

export function DashboardScreen({
  accessToken,
  onSignOut,
}: {
  accessToken: string;
  onSignOut: () => void;
}) {
  const [firstName, setFirstName] = useState<string>("there");

  useEffect(() => {
    fetchUserInfo(accessToken)
      .then((info) => setFirstName(info.given_name ?? info.name ?? "there"))
      .catch(() => setFirstName("there"));
  }, [accessToken]);

  return (
    <View style={styles.container}>
      <View style={styles.phone}>
        <View style={styles.header}>
          <Text style={styles.greeting}>Good evening, {firstName}</Text>
          <TouchableOpacity onPress={onSignOut}>
            <Text style={styles.signOut}>Sign out</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Checking · 4471</Text>
          <Text style={styles.balanceAmount}>$4,230.00</Text>
        </View>

        <View style={styles.tabs}>
          <Text style={styles.tab}>Transfer</Text>
          <Text style={styles.tab}>Pay</Text>
          <Text style={styles.tab}>Statement</Text>
          <Text style={styles.tab}>More</Text>
        </View>

        <Text style={styles.stubNote}>
          This dashboard is a stub — balances and transactions will be served
          by the Accounts service in a later slice.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f5f7",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  phone: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  greeting: {
    fontSize: 16,
    fontWeight: "600",
    color: "#14161a",
  },
  signOut: {
    color: "#3b6ef6",
    fontSize: 13,
    fontWeight: "500",
  },
  balanceCard: {
    backgroundColor: "#14161a",
    borderRadius: 12,
    padding: 18,
    marginBottom: 16,
  },
  balanceLabel: {
    color: "#9aa1b1",
    fontSize: 12,
    marginBottom: 6,
  },
  balanceAmount: {
    color: "white",
    fontSize: 28,
    fontWeight: "700",
  },
  tabs: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  tab: {
    color: "#4a5063",
    fontSize: 13,
  },
  stubNote: {
    color: "#9aa1b1",
    fontSize: 12,
    lineHeight: 18,
  },
});

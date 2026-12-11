import autocannon from 'autocannon';

async function runBenchmark() {
    const result = await autocannon({
        url: 'http://localhost:5000',
        connections: 50,
        duration: 10,
        method: 'GET',
    });

    console.log(result);
}

runBenchmark();
